import type { Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";
import { createBookingHandlers } from "./bookings.js";
import type { AuthConfig } from "./auth.js";

const config: AuthConfig = {
  jwtSecret: "test-secret-with-at-least-thirty-two-characters",
  jwtExpiresInSeconds: 3600,
};
const eventStartsAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

function makeEvent(overrides: Record<string, unknown> = {}) {
  return {
    id: "event-1",
    startsAt: eventStartsAt,
    ticketPrice: "25.50",
    availableSeats: 10,
    ...overrides,
  };
}

function makeBooking(overrides: Record<string, unknown> = {}) {
  return {
    id: "booking-1",
    userId: "user-1",
    eventId: "event-1",
    tickets: 2,
    ticketPriceAtBooking: "25.50",
    totalPrice: "51.00",
    status: "CONFIRMED",
    bookedAt: new Date(),
    event: { startsAt: eventStartsAt },
    ...overrides,
  };
}

function makeDatabase(options: {
  event?: ReturnType<typeof makeEvent> | null;
  booking?: ReturnType<typeof makeBooking> | null;
  seatUpdateCount?: number;
  cancellationUpdateCount?: number;
} = {}) {
  const event = options.event === undefined ? makeEvent() : options.event;
  const booking = options.booking === undefined ? makeBooking() : options.booking;
  const transaction = {
    event: {
      findUnique: vi.fn().mockResolvedValue(event),
      updateMany: vi.fn().mockResolvedValue({ count: options.seatUpdateCount ?? 1 }),
      update: vi.fn().mockResolvedValue(makeEvent({ availableSeats: 12 })),
    },
    booking: {
      findMany: vi.fn().mockResolvedValue([booking]),
      findUnique: vi.fn().mockResolvedValue(booking),
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) =>
        makeBooking({ ...data, id: "created-booking" }),
      ),
      updateMany: vi.fn().mockResolvedValue({ count: options.cancellationUpdateCount ?? 1 }),
    },
  };
  const database = {
    ...transaction,
    $transaction: vi.fn(async (callback: (tx: typeof transaction) => Promise<unknown>) => callback(transaction)),
  };
  return { database, transaction };
}

function makeRequest(options: {
  body?: unknown;
  query?: Record<string, unknown>;
  params?: Record<string, string>;
  auth?: { userId: string; role: "USER" | "ADMIN" };
} = {}) {
  return {
    body: options.body ?? {},
    query: options.query ?? {},
    params: options.params ?? { id: "event-1" },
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
  };
}

describe("POST /api/events/:id/book", () => {
  it("books tickets, snapshots the ticket price, and decrements seats in one transaction", async () => {
    const { database, transaction } = makeDatabase();
    const handlers = createBookingHandlers(database as never);
    const response = makeResponse();

    await handlers.book(
      makeRequest({ body: { tickets: 2, userId: "someone-else" } }),
      response as unknown as Response,
    );

    expect(response.statusCode).toBe(201);
    expect(database.$transaction).toHaveBeenCalledOnce();
    expect(transaction.event.updateMany).toHaveBeenCalledWith({
      where: { id: "event-1", availableSeats: { gte: 2 }, startsAt: { gt: expect.any(Date) }, deletedAt: null },
      data: { availableSeats: { decrement: 2 } },
    });
    expect(transaction.booking.create).toHaveBeenCalledWith({
      data: {
        userId: "user-1",
        eventId: "event-1",
        tickets: 2,
        ticketPriceAtBooking: "25.50",
        totalPrice: "51.00",
      },
      include: { event: true },
    });
  });

  it.each([0, -1, 1.5, "2", undefined])("rejects invalid ticket count %s", async (tickets) => {
    const { database, transaction } = makeDatabase();
    const handlers = createBookingHandlers(database as never);
    const response = makeResponse();

    await handlers.book(makeRequest({ body: { tickets } }), response as unknown as Response);

    expect(response.statusCode).toBe(400);
    expect(database.$transaction).not.toHaveBeenCalled();
    expect(transaction.booking.create).not.toHaveBeenCalled();
  });

  it("rejects requests for more seats than are available", async () => {
    const { database, transaction } = makeDatabase({ event: makeEvent({ availableSeats: 1 }) });
    const handlers = createBookingHandlers(database as never);
    const response = makeResponse();

    await handlers.book(makeRequest({ body: { tickets: 2 } }), response as unknown as Response);

    expect(response.statusCode).toBe(409);
    expect(transaction.event.updateMany).not.toHaveBeenCalled();
    expect(transaction.booking.create).not.toHaveBeenCalled();
  });

  it("rejects bookings for events that have already started", async () => {
    const { database, transaction } = makeDatabase({ event: makeEvent({ startsAt: new Date(Date.now() - 1000) }) });
    const handlers = createBookingHandlers(database as never);
    const response = makeResponse();

    await handlers.book(makeRequest({ body: { tickets: 1 } }), response as unknown as Response);

    expect(response.statusCode).toBe(409);
    expect(transaction.event.updateMany).not.toHaveBeenCalled();
    expect(transaction.booking.create).not.toHaveBeenCalled();
  });

  it("does not create a booking if the conditional seat update loses a race", async () => {
    const { database, transaction } = makeDatabase({ seatUpdateCount: 0 });
    const handlers = createBookingHandlers(database as never);
    const response = makeResponse();

    await handlers.book(makeRequest({ body: { tickets: 2 } }), response as unknown as Response);

    expect(response.statusCode).toBe(409);
    expect(transaction.booking.create).not.toHaveBeenCalled();
  });
});

describe("GET /api/bookings/me", () => {
  it("returns bookings filtered to the logged-in user", async () => {
    const { database, transaction } = makeDatabase();
    const handlers = createBookingHandlers(database as never);
    const response = makeResponse();

    await handlers.myBookings(makeRequest({ auth: { userId: "user-42", role: "USER" } }), response as unknown as Response);

    expect(response.statusCode).toBe(200);
    expect(transaction.booking.findMany).toHaveBeenCalledWith({
      where: { userId: "user-42" },
      include: { event: true },
      orderBy: { bookedAt: "desc" },
    });
  });
});

describe("POST /api/bookings/:id/cancel", () => {
  it("cancels a booking and returns its seats in the same transaction", async () => {
    const { database, transaction } = makeDatabase();
    const handlers = createBookingHandlers(database as never);
    const response = makeResponse();

    await handlers.cancel(makeRequest({ params: { id: "booking-1" } }), response as unknown as Response);

    expect(response.statusCode).toBe(200);
    expect(transaction.booking.updateMany).toHaveBeenCalledWith({
      where: {
        id: "booking-1",
        userId: "user-1",
        status: "CONFIRMED",
        event: { is: { startsAt: { gt: expect.any(Date) } } },
      },
      data: { status: "CANCELLED" },
    });
    expect(transaction.event.update).toHaveBeenCalledWith({
      where: { id: "event-1" },
      data: { availableSeats: { increment: 2 } },
    });
  });

  it("does not allow a different user to cancel the booking", async () => {
    const { database, transaction } = makeDatabase();
    const handlers = createBookingHandlers(database as never);
    const response = makeResponse();

    await handlers.cancel(
      makeRequest({ params: { id: "booking-1" }, auth: { userId: "user-2", role: "USER" } }),
      response as unknown as Response,
    );

    expect(response.statusCode).toBe(403);
    expect(transaction.booking.updateMany).not.toHaveBeenCalled();
    expect(transaction.event.update).not.toHaveBeenCalled();
  });

  it("rejects a booking that has already been cancelled", async () => {
    const { database, transaction } = makeDatabase({ booking: makeBooking({ status: "CANCELLED" }) });
    const handlers = createBookingHandlers(database as never);
    const response = makeResponse();

    await handlers.cancel(makeRequest({ params: { id: "booking-1" } }), response as unknown as Response);

    expect(response.statusCode).toBe(409);
    expect(transaction.booking.updateMany).not.toHaveBeenCalled();
    expect(transaction.event.update).not.toHaveBeenCalled();
  });

  it("does not return seats if another cancellation wins the conditional update", async () => {
    const { database, transaction } = makeDatabase({ cancellationUpdateCount: 0 });
    const handlers = createBookingHandlers(database as never);
    const response = makeResponse();

    await handlers.cancel(makeRequest({ params: { id: "booking-1" } }), response as unknown as Response);

    expect(response.statusCode).toBe(409);
    expect(transaction.event.update).not.toHaveBeenCalled();
  });

  it("rejects cancellations after the event has started", async () => {
    const past = new Date(Date.now() - 1000);
    const { database, transaction } = makeDatabase({ booking: makeBooking({ event: { startsAt: past } }) });
    const handlers = createBookingHandlers(database as never);
    const response = makeResponse();

    await handlers.cancel(makeRequest({ params: { id: "booking-1" } }), response as unknown as Response);

    expect(response.statusCode).toBe(409);
    expect(transaction.booking.updateMany).not.toHaveBeenCalled();
    expect(transaction.event.update).not.toHaveBeenCalled();
  });
});

describe("booking routes", () => {
  it("registers all booking endpoints behind JWT authentication", () => {
    const { database } = makeDatabase();
    const app = createApp(database as never, config);
    const routes = app.router.stack.flatMap((layer) => {
      const route = layer.route as unknown as
        | { path: string; stack: Array<{ handle: { name: string } }> }
        | undefined;
      return route?.path.startsWith("/api/bookings") || route?.path === "/api/events/:id/book"
        ? [route]
        : [];
    });

    expect(routes.map((route) => route.path)).toEqual(
      expect.arrayContaining([
        "/api/events/:id/book",
        "/api/bookings/me",
        "/api/bookings/:id/cancel",
      ]),
    );
    expect(routes.every((route) => route.stack[0]?.handle.name === "authenticate")).toBe(true);
  });
});
