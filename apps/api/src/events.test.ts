import type { Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";
import { createEventHandlers } from "./events.js";
import type { AuthConfig } from "./auth.js";

const config: AuthConfig = {
  jwtSecret: "test-secret-with-at-least-thirty-two-characters",
  jwtExpiresInSeconds: 3600,
};
const futureStart = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

function makeEvent(overrides: Record<string, unknown> = {}) {
  return {
    id: "event-1",
    code: "JAZZ-2030",
    name: "Jazz in the Park",
    venue: "Central Hall",
    category: "concert",
    startsAt: new Date(futureStart),
    ticketPrice: 45,
    availableSeats: 100,
    ...overrides,
  };
}

function makePrisma(event: ReturnType<typeof makeEvent> | null = null) {
  return {
    event: {
      findMany: vi.fn().mockResolvedValue(event ? [event] : []),
      findUnique: vi.fn().mockResolvedValue(event),
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) =>
        makeEvent({ ...data, id: "created-event" }),
      ),
      update: vi.fn().mockImplementation(async ({ where, data }: {
        where: { id: string };
        data: Record<string, unknown>;
      }) => makeEvent({ ...event, ...data, id: where.id })),
      delete: vi.fn().mockResolvedValue(event ?? makeEvent()),
    },
  };
}

function makeRequest(
  options: { body?: unknown; query?: Record<string, unknown>; auth?: { userId: string; role: "USER" | "ADMIN" } } = {},
) {
  return {
    body: options.body ?? {},
    query: options.query ?? {},
    params: { id: "event-1" },
    auth: options.auth ?? { userId: "user-1", role: "USER" },
  } as unknown as Request;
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
    send() {
      return this;
    },
  };
}

const admin = { userId: "admin-1", role: "ADMIN" as const };
const validEventInput = {
  code: "JAZZ-2030",
  name: "Jazz in the Park",
  venue: "Central Hall",
  category: "concert",
  startsAt: futureStart,
  ticketPrice: 45,
  availableSeats: 100,
};

describe("GET /api/events", () => {
  it("lists upcoming events for an authenticated user", async () => {
    const prisma = makePrisma(makeEvent());
    const handlers = createEventHandlers(prisma as never);
    const response = makeResponse();

    await handlers.list(makeRequest(), response as unknown as Response);

    expect(response.statusCode).toBe(200);
    expect(response.body).toEqual([makeEvent()]);
    expect(prisma.event.findMany).toHaveBeenCalledWith({
      where: { deletedAt: null, startsAt: { gt: expect.any(Date) } },
      orderBy: { startsAt: "asc" },
    });
  });

  it("searches by name, venue, category, date range, and price range", async () => {
    const prisma = makePrisma(makeEvent());
    const handlers = createEventHandlers(prisma as never);
    const response = makeResponse();

    await handlers.search(
      makeRequest({
        query: {
          name: "jazz",
          venue: "hall",
          category: "concert",
          dateFrom: "2027-01-10",
          dateTo: "2027-02-10",
          minPrice: "20",
          maxPrice: "75",
        },
      }),
      response as unknown as Response,
    );

    expect(response.statusCode).toBe(200);
    const args = prisma.event.findMany.mock.calls[0]?.[0];
    expect(args.where).toMatchObject({
      name: { contains: "jazz", mode: "insensitive" },
      venue: { contains: "hall", mode: "insensitive" },
      category: { equals: "concert", mode: "insensitive" },
      startsAt: {
        gt: expect.any(Date),
        gte: new Date("2027-01-10T00:00:00.000Z"),
        lte: new Date("2027-02-10T23:59:59.999Z"),
      },
      ticketPrice: { gte: 20, lte: 75 },
    });
  });

  it("rejects an invalid search range", async () => {
    const prisma = makePrisma();
    const handlers = createEventHandlers(prisma as never);
    const response = makeResponse();

    await handlers.search(
      makeRequest({ query: { minPrice: "90", maxPrice: "10" } }),
      response as unknown as Response,
    );

    expect(response.statusCode).toBe(400);
    expect(prisma.event.findMany).not.toHaveBeenCalled();
  });
});

describe("admin event operations", () => {
  it("creates an event for an admin", async () => {
    const prisma = makePrisma();
    const handlers = createEventHandlers(prisma as never);
    const response = makeResponse();

    await handlers.create(
      makeRequest({ body: validEventInput, auth: admin }),
      response as unknown as Response,
    );

    expect(response.statusCode).toBe(201);
    expect(prisma.event.create).toHaveBeenCalledWith({
      data: { ...validEventInput, code: "JAZZ-2030", startsAt: new Date(futureStart) },
    });
  });

  it("updates an event for an admin", async () => {
    const prisma = makePrisma(makeEvent());
    const handlers = createEventHandlers(prisma as never);
    const response = makeResponse();

    await handlers.update(
      makeRequest({ body: { name: "Jazz by the Lake" }, auth: admin }),
      response as unknown as Response,
    );

    expect(response.statusCode).toBe(200);
    expect(prisma.event.update).toHaveBeenCalledWith({
      where: { id: "event-1" },
      data: { name: "Jazz by the Lake" },
    });
  });

  it("deletes an event for an admin", async () => {
    const prisma = makePrisma(makeEvent());
    const handlers = createEventHandlers(prisma as never);
    const response = makeResponse();

    await handlers.remove(makeRequest({ auth: admin }), response as unknown as Response);

    expect(response.statusCode).toBe(204);
    expect(prisma.event.update).toHaveBeenCalledWith({
      where: { id: "event-1" },
      data: { deletedAt: expect.any(Date) },
    });
  });

  it("adds seats atomically for an admin", async () => {
    const prisma = makePrisma(makeEvent());
    const handlers = createEventHandlers(prisma as never);
    const response = makeResponse();

    await handlers.addSeats(
      makeRequest({ body: { seats: 50 }, auth: admin }),
      response as unknown as Response,
    );

    expect(response.statusCode).toBe(200);
    expect(prisma.event.update).toHaveBeenCalledWith({
      where: { id: "event-1" },
      data: { availableSeats: { increment: 50 } },
    });
  });

  it.each(["create", "update", "remove", "addSeats"] as const)(
    "blocks a regular user from the admin %s operation",
    async (operation) => {
      const prisma = makePrisma(makeEvent());
      const handlers = createEventHandlers(prisma as never);
      const response = makeResponse();
      const request = makeRequest({ body: validEventInput, auth: { userId: "user-1", role: "USER" } });

      await handlers[operation](request, response as unknown as Response);

      expect(response.statusCode).toBe(403);
      expect(prisma.event.create).not.toHaveBeenCalled();
      expect(prisma.event.update).not.toHaveBeenCalled();
      expect(prisma.event.delete).not.toHaveBeenCalled();
    },
  );

  it("rejects invalid event data", async () => {
    const prisma = makePrisma();
    const handlers = createEventHandlers(prisma as never);
    const response = makeResponse();

    await handlers.create(
      makeRequest({ body: { ...validEventInput, ticketPrice: -2, availableSeats: 1.5 }, auth: admin }),
      response as unknown as Response,
    );

    expect(response.statusCode).toBe(400);
    expect(prisma.event.create).not.toHaveBeenCalled();
  });

  it("rejects duplicate event codes", async () => {
    const prisma = makePrisma(makeEvent());
    const handlers = createEventHandlers(prisma as never);
    const response = makeResponse();

    await handlers.create(
      makeRequest({ body: validEventInput, auth: admin }),
      response as unknown as Response,
    );

    expect(response.statusCode).toBe(409);
    expect(prisma.event.create).not.toHaveBeenCalled();
  });
});

describe("event routes", () => {
  it("registers protected list, search, and admin event endpoints", () => {
    const app = createApp(makePrisma() as never, config);
    const eventRoutes = app.router.stack.flatMap((layer) => {
      const route = layer.route as unknown as
        | { path: string; stack: Array<{ handle: { name: string } }> }
        | undefined;
      return route?.path.startsWith("/api/events") ? [route] : [];
    });

    expect(eventRoutes.map((route) => route.path)).toEqual(
      expect.arrayContaining([
        "/api/events/search",
        "/api/events",
        "/api/events/:id",
        "/api/events/:id/add-seats",
      ]),
    );
    expect(eventRoutes.every((route) => route.stack[0]?.handle.name === "authenticate")).toBe(true);
  });
});
