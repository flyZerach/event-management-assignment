import bcrypt from "bcryptjs";
import { describe, expect, it, vi } from "vitest";
import {
  localAdminSettingsFromEnvironment,
  provisionLocalAdmin,
} from "./local-admin.js";

const settings = {
  name: "Local Admin",
  email: "admin@example.com",
  password: "local-admin-passphrase-2030",
};

describe("local admin environment settings", () => {
  it("requires explicit name, email, and strong password settings", () => {
    expect(() => localAdminSettingsFromEnvironment({})).toThrow(/ADMIN_NAME/);
    expect(() =>
      localAdminSettingsFromEnvironment({
        ADMIN_NAME: settings.name,
        ADMIN_EMAIL: settings.email,
        ADMIN_PASSWORD: "short",
      }),
    ).toThrow(/at least 16 characters/);
  });

  it("normalizes a complete environment configuration", () => {
    expect(
      localAdminSettingsFromEnvironment({
        ADMIN_NAME: settings.name,
        ADMIN_EMAIL: " ADMIN@EXAMPLE.COM ",
        ADMIN_PASSWORD: settings.password,
      }),
    ).toEqual(settings);
  });
});

describe("provisionLocalAdmin", () => {
  it("creates an ADMIN with a bcrypt hash", async () => {
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockImplementation(async ({ data }) => ({ id: "admin-1", ...data })),
      },
    };

    const user = await provisionLocalAdmin(prisma as never, settings);

    expect(prisma.user.create).toHaveBeenCalledWith({
      data: {
        name: settings.name,
        email: settings.email,
        passwordHash: expect.any(String),
        role: "ADMIN",
      },
    });
    expect(user).toEqual({ id: "admin-1", name: settings.name, email: settings.email, role: "ADMIN" });
    const storedHash = prisma.user.create.mock.calls[0]?.[0].data.passwordHash;
    await expect(bcrypt.compare(settings.password, storedHash)).resolves.toBe(true);
  });

  it("refuses to overwrite or promote an existing account", async () => {
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({ id: "user-1", role: "USER" }),
        create: vi.fn(),
      },
    };

    await expect(provisionLocalAdmin(prisma as never, settings)).rejects.toThrow(/already exists/);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });
});
