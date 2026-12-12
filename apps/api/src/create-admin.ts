import dotenv from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { localAdminSettingsFromEnvironment, provisionLocalAdmin } from "./local-admin.js";

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), "../../../.env") });

const { PrismaClient } = (await import("@prisma/client")) as unknown as {
  PrismaClient: new () => {
    user: {
      findUnique: (args: { where: { email: string } }) => Promise<unknown>;
      create: (args: { data: Record<string, unknown> }) => Promise<unknown>;
    };
    $disconnect: () => Promise<void>;
  };
};

const prisma = new PrismaClient();
try {
  const settings = localAdminSettingsFromEnvironment();
  const user = await provisionLocalAdmin(prisma as never, settings);
  console.log(`Created local admin account: ${user.email}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : "Unable to create local admin account");
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
