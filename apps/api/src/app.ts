import cors from "cors";
import express from "express";
import { createAuthHandlers, type AuthConfig, type AuthDatabase } from "./auth.js";
import { createBookingHandlers, type BookingDatabase } from "./bookings.js";
import { createEventHandlers, type EventsDatabase } from "./events.js";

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

export type AppDatabase = HealthDatabase & AuthDatabase & EventsDatabase & BookingDatabase;

export function createApp(prisma: AppDatabase, authConfig: AuthConfig) {
  const app = express();
  const auth = createAuthHandlers(prisma, authConfig);
  const events = createEventHandlers(prisma);
  const bookings = createBookingHandlers(prisma);

  app.use(cors());
  app.use(express.json());

  app.get("/api/events/search", auth.authenticate, events.search);
  app.get("/api/health", createHealthHandler(prisma));
  app.post("/api/auth/register", auth.register);
  app.post("/api/auth/login", auth.login);
  app.get("/api/events", auth.authenticate, events.list);
  app.post("/api/events", auth.authenticate, events.create);
  app.post("/api/events/:id/book", auth.authenticate, bookings.book);
  app.put("/api/events/:id", auth.authenticate, events.update);
  app.delete("/api/events/:id", auth.authenticate, events.remove);
  app.post("/api/events/:id/add-seats", auth.authenticate, events.addSeats);
  app.get("/api/bookings/me", auth.authenticate, bookings.myBookings);
  app.post("/api/bookings/:id/cancel", auth.authenticate, bookings.cancel);

  return app;
}
