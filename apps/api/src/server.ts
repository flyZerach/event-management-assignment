import "dotenv/config";
import { createApp, type HealthDatabase } from "./app.js";

const { PrismaClient } = (await import("@prisma/client")) as unknown as {
  PrismaClient: new () => HealthDatabase & { $disconnect(): Promise<void> };
};
const prisma = new PrismaClient();
const app = createApp(prisma);
const port = Number(process.env.API_PORT ?? 3000);

const server = app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});

async function shutdown() {
  server.close();
  await prisma.$disconnect();
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
