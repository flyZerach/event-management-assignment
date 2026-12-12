import type { Request, Response } from "express";

interface EventForBooking {
  id: string;
  startsAt: Date;
  ticketPrice: unknown;
  availableSeats: number;
  deletedAt?: Date | null;
}

interface BookingRecord {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  ticketPriceAtBooking: unknown;
  totalPrice: unknown;
  status: "CONFIRMED" | "CANCELLED";
  bookedAt: Date;
  event?: { startsAt: Date };
}

interface BookingTransaction {
  event: {
    findUnique(args: {
      where: { id: string };
      select: { id: true; startsAt: true; ticketPrice: true; availableSeats: true; deletedAt: true };
    }): Promise<EventForBooking | null>;
    updateMany(args: {
      where: { id: string; availableSeats: { gte: number }; startsAt: { gt: Date }; deletedAt: null };
      data: { availableSeats: { decrement: number } };
    }): Promise<{ count: number }>;
    update(args: {
      where: { id: string };
      data: { availableSeats: { increment: number } };
    }): Promise<unknown>;
  };
  booking: {
    findUnique(args: {
      where: { id: string };
      include: { event: true };
    }): Promise<BookingRecord | null>;
    create(args: {
      data: {
        userId: string;
        eventId: string;
        tickets: number;
        ticketPriceAtBooking: string;
        totalPrice: string;
      };
      include: { event: true };
    }): Promise<BookingRecord>;
    updateMany(args: {
      where: {
        id: string;
        userId: string;
        status: "CONFIRMED";
        event: { is: { startsAt: { gt: Date } } };
      };
      data: { status: "CANCELLED" };
    }): Promise<{ count: number }>;
  };
}

export interface BookingDatabase extends BookingTransaction {
  $transaction<T>(callback: (transaction: BookingTransaction) => Promise<T>): Promise<T>;
  booking: BookingTransaction["booking"] & {
    findMany(args: {
      where: { userId: string };
      include: { event: true };
      orderBy: { bookedAt: "desc" };
    }): Promise<BookingRecord[]>;
  };
}

type BookingResult =
  | { kind: "created"; booking: BookingRecord }
  | { kind: "not-found" }
  | { kind: "past-event" }
  | { kind: "insufficient-seats" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function prismaErrorCode(error: unknown): unknown {
  return isRecord(error) ? error.code : undefined;
}

function routeId(request: Request): string | null {
  const id = request.params.id;
  return typeof id === "string" && id.length > 0 ? id : null;
}

function authenticatedUserId(request: Request, response: Response): string | null {
  if (!request.auth?.userId) {
    response.status(401).json({ error: "Authentication required" });
    return null;
  }
  return request.auth.userId;
}

function wholeTicketCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 1 && value <= 2_147_483_647;
}

function priceSnapshot(ticketPrice: unknown, tickets: number): { ticketPriceAtBooking: string; totalPrice: string } | null {
  const price = typeof ticketPrice === "number" ? ticketPrice.toFixed(2) : String(ticketPrice);
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(price);
  if (!match) return null;

  const ticketCents = BigInt(match[1]) * 100n + BigInt((match[2] ?? "").padEnd(2, "0") || "0");
  const totalCents = ticketCents * BigInt(tickets);
  if (ticketCents > 9_999_999_999n || totalCents > 9_999_999_999n) return null;
  const format = (cents: bigint) => `${cents / 100n}.${(cents % 100n).toString().padStart(2, "0")}`;
  return { ticketPriceAtBooking: format(ticketCents), totalPrice: format(totalCents) };
}

export function createBookingHandlers(database: BookingDatabase) {
  async function book(request: Request, response: Response) {
    const userId = authenticatedUserId(request, response);
    if (!userId) return;
    const eventId = routeId(request);
    if (!eventId) return response.status(400).json({ error: "Invalid event ID" });
    const tickets = isRecord(request.body) ? request.body.tickets : undefined;
    if (!wholeTicketCount(tickets)) {
      return response.status(400).json({ error: "Tickets must be a whole number greater than zero" });
    }

    try {
      const result = await database.$transaction<BookingResult>(async (transaction) => {
        const event = await transaction.event.findUnique({
          where: { id: eventId },
          select: { id: true, startsAt: true, ticketPrice: true, availableSeats: true, deletedAt: true },
        });
        if (!event || event.deletedAt) return { kind: "not-found" };
        const now = new Date();
        if (event.startsAt.getTime() <= now.getTime()) return { kind: "past-event" };
        if (event.availableSeats < tickets) return { kind: "insufficient-seats" };

        const price = priceSnapshot(event.ticketPrice, tickets);
        if (!price) throw new Error("Ticket price exceeds the supported booking total");

        const updated = await transaction.event.updateMany({
          where: { id: eventId, availableSeats: { gte: tickets }, startsAt: { gt: new Date() }, deletedAt: null },
          data: { availableSeats: { decrement: tickets } },
        });
        if (updated.count !== 1) {
          const currentEvent = await transaction.event.findUnique({
            where: { id: eventId },
            select: { id: true, startsAt: true, ticketPrice: true, availableSeats: true, deletedAt: true },
          });
          if (!currentEvent || currentEvent.deletedAt) return { kind: "not-found" };
          if (currentEvent.startsAt.getTime() <= Date.now()) return { kind: "past-event" };
          return { kind: "insufficient-seats" };
        }

        const booking = await transaction.booking.create({
          data: { userId, eventId, tickets, ...price },
          include: { event: true },
        });
        return { kind: "created", booking };
      });

      if (result.kind === "not-found") return response.status(404).json({ error: "Event not found" });
      if (result.kind === "past-event") return response.status(409).json({ error: "This event has already started" });
      if (result.kind === "insufficient-seats") {
        return response.status(409).json({ error: "Not enough seats are available" });
      }
      return response.status(201).json(result.booking);
    } catch (error) {
      if (prismaErrorCode(error) === "P2034") {
        return response.status(409).json({ error: "Booking changed concurrently; please retry" });
      }
      return response.status(500).json({ error: "Unable to book tickets" });
    }
  }

  async function myBookings(request: Request, response: Response) {
    const userId = authenticatedUserId(request, response);
    if (!userId) return;
    try {
      const bookings = await database.booking.findMany({
        where: { userId },
        include: { event: true },
        orderBy: { bookedAt: "desc" },
      });
      return response.status(200).json(bookings);
    } catch {
      return response.status(500).json({ error: "Unable to list bookings" });
    }
  }

  async function cancel(request: Request, response: Response) {
    const userId = authenticatedUserId(request, response);
    if (!userId) return;
    const bookingId = routeId(request);
    if (!bookingId) return response.status(400).json({ error: "Invalid booking ID" });

    try {
      const result = await database.$transaction(async (transaction) => {
        const booking = await transaction.booking.findUnique({
          where: { id: bookingId },
          include: { event: true },
        });
        if (!booking) return { kind: "not-found" as const };
        if (booking.userId !== userId) return { kind: "forbidden" as const };
        if (booking.status !== "CONFIRMED") return { kind: "already-cancelled" as const };
        if (!booking.event || booking.event.startsAt.getTime() <= Date.now()) {
          return { kind: "event-started" as const };
        }

        const changed = await transaction.booking.updateMany({
          where: {
            id: bookingId,
            userId,
            status: "CONFIRMED",
            event: { is: { startsAt: { gt: new Date() } } },
          },
          data: { status: "CANCELLED" },
        });
        if (changed.count !== 1) return { kind: "already-cancelled" as const };

        await transaction.event.update({
          where: { id: booking.eventId },
          data: { availableSeats: { increment: booking.tickets } },
        });
        return { kind: "cancelled" as const, booking: { ...booking, status: "CANCELLED" as const } };
      });

      if (result.kind === "not-found") return response.status(404).json({ error: "Booking not found" });
      if (result.kind === "forbidden") return response.status(403).json({ error: "You can only cancel your own bookings" });
      if (result.kind === "already-cancelled") {
        return response.status(409).json({ error: "Booking has already been cancelled" });
      }
      if (result.kind === "event-started") {
        return response.status(409).json({ error: "This booking can no longer be cancelled" });
      }
      return response.status(200).json(result.booking);
    } catch (error) {
      if (prismaErrorCode(error) === "P2034") {
        return response.status(409).json({ error: "Booking changed concurrently; please retry" });
      }
      return response.status(500).json({ error: "Unable to cancel booking" });
    }
  }

  return { book, myBookings, cancel };
}
