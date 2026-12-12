import dotenv from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { authConfigFromEnvironment } from "./auth.js";
import { createApp, type AppDatabase } from "./app.js";

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), "../../../.env") });

const { PrismaClient } = (await import("@prisma/client")) as unknown as {
  PrismaClient: new () => AppDatabase & { $disconnect(): Promise<void> };
};
const prisma = new PrismaClient();
const app = createApp(prisma, authConfigFromEnvironment());
const port = Number(process.env.API_PORT ?? 3000);

const server = app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});

server.on("error", (error) => {
  console.error("API server failed", error);
  process.exitCode = 1;
});

async function shutdown() {
  server.close();
  await prisma.$disconnect();
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
