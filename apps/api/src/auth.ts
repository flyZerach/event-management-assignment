import bcrypt from "bcryptjs";
import type { NextFunction, Request, Response } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";

export type UserRole = "USER" | "ADMIN";

export interface AuthUserRecord {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  passwordHash: string;
}

export interface AuthDatabase {
  user: {
    findUnique(args: { where: { email: string } }): Promise<AuthUserRecord | null>;
    create(args: {
      data: { name: string; email: string; passwordHash: string; role: UserRole };
    }): Promise<AuthUserRecord>;
  };
}

export interface AuthConfig {
  jwtSecret: string;
  jwtExpiresInSeconds: number;
}

export interface AuthClaims {
  userId: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthClaims;
    }
  }
}

export function authConfigFromEnvironment(
  environment: NodeJS.ProcessEnv = process.env,
): AuthConfig {
  const jwtSecret = environment.JWT_SECRET;
  if (!jwtSecret || Buffer.byteLength(jwtSecret, "utf8") < 32) {
    throw new Error("JWT_SECRET must be set to a value of at least 32 bytes");
  }

  const jwtExpiresInSeconds = Number(environment.JWT_EXPIRES_IN_SECONDS ?? 3600);
  if (!Number.isSafeInteger(jwtExpiresInSeconds) || jwtExpiresInSeconds <= 0) {
    throw new Error("JWT_EXPIRES_IN_SECONDS must be a positive integer");
  }

  return { jwtSecret, jwtExpiresInSeconds };
}

type RegistrationInput = { name: string; email: string; password: string };
type LoginInput = { email: string; password: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

function validateRegistration(value: unknown): RegistrationInput | null {
  if (!isRecord(value)) return null;

  const name = typeof value.name === "string" ? value.name.trim() : "";
  const email = normalizeEmail(value.email);
  const password = value.password;
  if (
    !name ||
    name.length > 100 ||
    !email ||
    typeof password !== "string" ||
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return null;
  }

  return { name, email, password };
}

function validateLogin(value: unknown): LoginInput | null {
  if (!isRecord(value)) return null;
  const email = normalizeEmail(value.email);
  const password = value.password;
  if (
    !email ||
    typeof password !== "string" ||
    password.length === 0 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return null;
  }
  return { email, password };
}

function publicUser(user: AuthUserRecord) {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

function signToken(user: AuthUserRecord, config: AuthConfig): string {
  return jwt.sign(
    { role: user.role },
    config.jwtSecret,
    {
      algorithm: "HS256",
      subject: user.id,
      expiresIn: config.jwtExpiresInSeconds,
    },
  );
}

function isDuplicateEmailError(error: unknown): boolean {
  return isRecord(error) && error.code === "P2002";
}

export function createAuthHandlers(database: AuthDatabase, config: AuthConfig) {
  if (!config.jwtSecret || Buffer.byteLength(config.jwtSecret, "utf8") < 32) {
    throw new Error("JWT secret must be at least 32 bytes");
  }
  if (!Number.isSafeInteger(config.jwtExpiresInSeconds) || config.jwtExpiresInSeconds <= 0) {
    throw new Error("JWT expiry must be a positive integer number of seconds");
  }

  async function register(request: Request, response: Response) {
    const input = validateRegistration(request.body);
    if (!input) {
      return response.status(400).json({
        error: "Invalid registration input",
        details: "Provide a name, valid email, and password of at least 8 characters",
      });
    }

    try {
      const existingUser = await database.user.findUnique({ where: { email: input.email } });
      if (existingUser) {
        return response.status(409).json({ error: "An account with this email already exists" });
      }

      const passwordHash = await bcrypt.hash(input.password, 12);
      const user = await database.user.create({
        data: {
          name: input.name,
          email: input.email,
          passwordHash,
          role: "USER",
        },
      });

      return response.status(201).json({ user: publicUser(user), token: signToken(user, config) });
    } catch (error) {
      if (isDuplicateEmailError(error)) {
        return response.status(409).json({ error: "An account with this email already exists" });
      }
      return response.status(500).json({ error: "Unable to register user" });
    }
  }

  async function login(request: Request, response: Response) {
    const input = validateLogin(request.body);
    if (!input) {
      return response.status(400).json({ error: "Invalid login input" });
    }

    try {
      const user = await database.user.findUnique({ where: { email: input.email } });
      if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
        return response.status(401).json({ error: "Invalid email or password" });
      }

      return response.status(200).json({ user: publicUser(user), token: signToken(user, config) });
    } catch {
      return response.status(500).json({ error: "Unable to log in" });
    }
  }

  function authenticate(request: Request, response: Response, next: NextFunction) {
    const authorization = request.get("authorization");
    if (!authorization?.startsWith("Bearer ")) {
      return response.status(401).json({ error: "Authentication required" });
    }

    try {
      const verified = jwt.verify(authorization.slice("Bearer ".length), config.jwtSecret, {
        algorithms: ["HS256"],
      });
      if (typeof verified === "string") throw new Error("Invalid token payload");

      const claims = verified as JwtPayload & { role?: unknown };
      if (
        typeof claims.sub !== "string" ||
        (claims.role !== "USER" && claims.role !== "ADMIN")
      ) {
        throw new Error("Invalid token claims");
      }

      request.auth = { userId: claims.sub, role: claims.role };
      return next();
    } catch {
      return response.status(401).json({ error: "Invalid or expired token" });
    }
  }

  return { register, login, authenticate };
}
