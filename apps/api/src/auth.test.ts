import type { Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";
import { createAuthHandlers, type AuthConfig } from "./auth.js";

const SECRET = "test-secret-with-at-least-thirty-two-characters";
const PASSWORD = "correct horse battery staple";
const config: AuthConfig = { jwtSecret: SECRET, jwtExpiresInSeconds: 3600 };

type User = {
  id: string;
  name: string;
  email: string;
  role: "USER" | "ADMIN";
  passwordHash: string;
};

function makePrisma(seed: User[] = []) {
  const users = new Map(seed.map((user) => [user.email, user]));
  return {
    user: {
      findUnique: vi.fn(async ({ where }: { where: { email: string } }) => users.get(where.email) ?? null),
      create: vi.fn(async ({ data }: { data: Omit<User, "id"> }) => {
        const user = { id: "new-user-id", ...data };
        users.set(user.email, user);
        return user;
      }),
    },
  };
}

function makeResponse() {
  return {
    statusCode: 200,
    body: undefined as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(body: unknown) {
      this.body = body;
      return this;
    },
  };
}

function makeRequest(body: unknown = {}, authorization?: string) {
  return {
    body,
    headers: authorization ? { authorization } : {},
    get: (header: string) => (header.toLowerCase() === "authorization" ? authorization : undefined),
  } as unknown as Request;
}

function makeStoredUser(passwordHash: string): User {
  return {
    id: "user-1",
    name: "Ada Lovelace",
    email: "ada@example.com",
    role: "USER",
    passwordHash,
  };
}

describe("POST /api/auth/register", () => {
  it("registers a valid user with USER role and returns no password hash", async () => {
    const prisma = makePrisma();
    const handlers = createAuthHandlers(prisma as never, config);
    const response = makeResponse();

    await handlers.register(
      makeRequest({
        name: "Ada Lovelace",
        email: "ADA@example.com",
        password: PASSWORD,
        role: "ADMIN",
      }),
      response as unknown as Response,
    );

    expect(response.statusCode).toBe(201);
    expect(prisma.user.create).toHaveBeenCalledWith({
      data: {
        name: "Ada Lovelace",
        email: "ada@example.com",
        passwordHash: expect.any(String),
        role: "USER",
      },
    });
    expect(response.body).toMatchObject({
      user: { id: "new-user-id", name: "Ada Lovelace", email: "ada@example.com", role: "USER" },
      token: expect.any(String),
    });
    expect(JSON.stringify(response.body)).not.toContain("passwordHash");
  });

  it.each([
    { body: { email: "ada@example.com", password: PASSWORD } },
    { body: { name: "Ada", email: "not-an-email", password: PASSWORD } },
    { body: { name: "Ada", email: "ada@example.com", password: "short" } },
  ])("rejects invalid registration input", async ({ body }) => {
    const prisma = makePrisma();
    const handlers = createAuthHandlers(prisma as never, config);
    const response = makeResponse();

    await handlers.register(makeRequest(body), response as unknown as Response);

    expect(response.statusCode).toBe(400);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it("rejects an email that is already registered", async () => {
    const prisma = makePrisma([makeStoredUser("existing-hash")]);
    const handlers = createAuthHandlers(prisma as never, config);
    const response = makeResponse();

    await handlers.register(
      makeRequest({ name: "Ada", email: "ADA@example.com", password: PASSWORD }),
      response as unknown as Response,
    );

    expect(response.statusCode).toBe(409);
    expect(response.body).toMatchObject({ error: "An account with this email already exists" });
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it("stores a bcrypt hash instead of the submitted password", async () => {
    const prisma = makePrisma();
    const handlers = createAuthHandlers(prisma as never, config);

    await handlers.register(
      makeRequest({ name: "Ada", email: "ada@example.com", password: PASSWORD }),
      makeResponse() as unknown as Response,
    );

    const storedHash = prisma.user.create.mock.calls[0]?.[0].data.passwordHash;
    expect(storedHash).toMatch(/^\$2[aby]\$/);
    expect(storedHash).not.toBe(PASSWORD);
    await expect(bcrypt.compare(PASSWORD, storedHash)).resolves.toBe(true);
  });
});

describe("POST /api/auth/login", () => {
  it("logs in with the correct password and returns a signed, expiring token", async () => {
    const passwordHash = await bcrypt.hash(PASSWORD, 4);
    const prisma = makePrisma([makeStoredUser(passwordHash)]);
    const handlers = createAuthHandlers(prisma as never, config);
    const response = makeResponse();

    await handlers.login(
      makeRequest({ email: "ADA@example.com", password: PASSWORD }),
      response as unknown as Response,
    );

    expect(response.statusCode).toBe(200);
    const result = response.body as { user: Omit<User, "passwordHash">; token: string };
    expect(result.user).toEqual({
      id: "user-1",
      name: "Ada Lovelace",
      email: "ada@example.com",
      role: "USER",
    });
    expect(JSON.stringify(result)).not.toContain("passwordHash");
    expect(jwt.verify(result.token, SECRET)).toMatchObject({ sub: "user-1", role: "USER" });
    expect(jwt.decode(result.token)).toHaveProperty("exp");
  });

  it("rejects an incorrect password", async () => {
    const passwordHash = await bcrypt.hash(PASSWORD, 4);
    const prisma = makePrisma([makeStoredUser(passwordHash)]);
    const handlers = createAuthHandlers(prisma as never, config);
    const response = makeResponse();

    await handlers.login(
      makeRequest({ email: "ada@example.com", password: "wrong password" }),
      response as unknown as Response,
    );

    expect(response.statusCode).toBe(401);
    expect(response.body).toMatchObject({ error: "Invalid email or password" });
  });
});

describe("JWT authentication middleware", () => {
  it("accepts a valid bearer token and attaches its user claims", () => {
    const handlers = createAuthHandlers(makePrisma() as never, config);
    const request = makeRequest({}, `Bearer ${jwt.sign({ role: "USER" }, SECRET, { subject: "user-1", expiresIn: 60 })}`) as Request & {
      auth?: { userId: string; role: string };
    };
    const next: NextFunction = vi.fn();

    handlers.authenticate(request, makeResponse() as unknown as Response, next);

    expect(request.auth).toEqual({ userId: "user-1", role: "USER" });
    expect(next).toHaveBeenCalledOnce();
    expect(next).toHaveBeenCalledWith();
  });

  it.each([undefined, "Bearer invalid.token.value"]) (
    "rejects missing or invalid bearer tokens (%s)",
    (authorization) => {
      const handlers = createAuthHandlers(makePrisma() as never, config);
      const response = makeResponse();
      const next: NextFunction = vi.fn();

      handlers.authenticate(
        makeRequest({}, authorization) as Request,
        response as unknown as Response,
        next,
      );

      expect(response.statusCode).toBe(401);
      expect(next).not.toHaveBeenCalled();
    },
  );
});

describe("authentication routes", () => {
  it("registers POST registration and login endpoints", () => {
    const app = createApp(makePrisma() as never, config);
    const postRoutes = app.router.stack.flatMap((layer) => {
      const route = layer.route as unknown as
        | { path: string; methods: { post?: boolean } }
        | undefined;
      return route?.methods.post ? [route.path] : [];
    });

    expect(postRoutes).toContain("/api/auth/register");
    expect(postRoutes).toContain("/api/auth/login");
  });
});
