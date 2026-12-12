import bcrypt from "bcryptjs";
import type { AuthDatabase, AuthUserRecord } from "./auth.js";

export interface LocalAdminSettings {
  name: string;
  email: string;
  password: string;
}

export interface LocalAdminDatabase extends AuthDatabase {}

function validEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function localAdminSettingsFromEnvironment(
  environment: NodeJS.ProcessEnv = process.env,
): LocalAdminSettings {
  const name = environment.ADMIN_NAME?.trim();
  const email = environment.ADMIN_EMAIL?.trim().toLowerCase();
  const password = environment.ADMIN_PASSWORD;
  if (!name) throw new Error("ADMIN_NAME must be set");
  if (!email || !validEmail(email)) throw new Error("ADMIN_EMAIL must be a valid email address");
  if (!password || password.length < 16 || Buffer.byteLength(password, "utf8") > 72) {
    throw new Error("ADMIN_PASSWORD must be at least 16 characters and no more than 72 bytes");
  }
  return { name, email, password };
}

function publicUser(user: AuthUserRecord) {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

export async function provisionLocalAdmin(
  database: LocalAdminDatabase,
  settings: LocalAdminSettings,
) {
  const existing = await database.user.findUnique({ where: { email: settings.email } });
  if (existing) {
    throw new Error("An account with this email already exists; no account was changed");
  }

  const passwordHash = await bcrypt.hash(settings.password, 12);
  const user = await database.user.create({
    data: {
      name: settings.name,
      email: settings.email,
      passwordHash,
      role: "ADMIN",
    },
  });
  return publicUser(user);
}
