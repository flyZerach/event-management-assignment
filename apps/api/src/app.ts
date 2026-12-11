import cors from "cors";
import express from "express";

export interface HealthDatabase {
  $queryRaw(query: TemplateStringsArray, ...values: unknown[]): Promise<unknown>;
}

export function createHealthHandler(prisma: HealthDatabase) {
  return async (_request: express.Request, response: express.Response) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      response.status(200).json({ status: "ok", database: "connected" });
    } catch {
      response.status(503).json({ status: "error", database: "disconnected" });
    }
  };
}

export function createApp(prisma: HealthDatabase) {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get("/api/health", createHealthHandler(prisma));

  return app;
}
