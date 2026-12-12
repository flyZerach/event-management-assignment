import type { Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { createApp, createHealthHandler } from "./app.js";

describe("GET /api/health", () => {
  it("returns a healthy status after checking the database", async () => {
    const prisma = { $queryRaw: vi.fn().mockResolvedValue([{ result: 1 }]) };
    const response = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await createHealthHandler(prisma as never)({} as never, response as unknown as Response);

    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith({ status: "ok", database: "connected" });
    expect(prisma.$queryRaw).toHaveBeenCalledOnce();
  });

  it("reports an unavailable database when the database check fails", async () => {
    const prisma = { $queryRaw: vi.fn().mockRejectedValue(new Error("offline")) };
    const response = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await createHealthHandler(prisma as never)({} as never, response as unknown as Response);

    expect(response.status).toHaveBeenCalledWith(503);
    expect(response.json).toHaveBeenCalledWith({ status: "error", database: "disconnected" });
  });

  it("registers the handler at the health endpoint", () => {
    const app = createApp(
      { $queryRaw: vi.fn() } as never,
      { jwtSecret: "test-secret-with-at-least-thirty-two-characters", jwtExpiresInSeconds: 3600 },
    );

    expect(app.router.stack.some((layer) => layer.route?.path === "/api/health")).toBe(true);
  });
});
