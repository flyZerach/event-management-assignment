import cors from "cors";
import express from "express";
import { createAuthHandlers, type AuthConfig, type AuthDatabase } from "./auth.js";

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

export type AppDatabase = HealthDatabase & AuthDatabase;

export function createApp(prisma: AppDatabase, authConfig: AuthConfig) {
  const app = express();
  const auth = createAuthHandlers(prisma, authConfig);

  app.use(cors());
  app.use(express.json());

  app.get("/api/health", createHealthHandler(prisma));
  app.post("/api/auth/register", auth.register);
  app.post("/api/auth/login", auth.login);

  return app;
}
