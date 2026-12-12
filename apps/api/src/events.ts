import type { Request, Response } from "express";

type EventRole = "USER" | "ADMIN";

export interface EventRecord {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: Date;
  ticketPrice: unknown;
  availableSeats: number;
  deletedAt?: Date | null;
}

interface EventData {
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: Date;
  ticketPrice: number;
  availableSeats: number;
}

type EventPatch = Partial<EventData> & { deletedAt?: Date };

interface EventWhere {
  deletedAt?: null;
  startsAt?: { gt?: Date; gte?: Date; lte?: Date };
  ticketPrice?: { gte?: number; lte?: number };
  name?: { contains: string; mode: "insensitive" };
  venue?: { contains: string; mode: "insensitive" };
  category?: { equals: string; mode: "insensitive" };
}

export interface EventsDatabase {
  event: {
    findMany(args: { where: EventWhere; orderBy: { startsAt: "asc" } }): Promise<EventRecord[]>;
    findUnique(args: { where: { id?: string; code?: string } }): Promise<EventRecord | null>;
    create(args: { data: EventData }): Promise<EventRecord>;
    update(args: { where: { id: string }; data: EventPatch | { availableSeats: { increment: number } } }): Promise<EventRecord>;
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredText(value: unknown, maxLength = 120): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  return normalized.length > 0 && normalized.length <= maxLength ? normalized : null;
}

function normalizeCode(value: unknown): string | null {
  const code = requiredText(value, 32)?.toUpperCase();
  return code && /^[A-Z0-9][A-Z0-9_-]{1,31}$/.test(code) ? code : null;
}

function futureDate(value: unknown): Date | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) return null;
  return date;
}

function isValidPrice(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function isValidSeatCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function parseCreateInput(value: unknown): EventData | null {
  if (!isRecord(value)) return null;
  const code = normalizeCode(value.code);
  const name = requiredText(value.name, 160);
  const venue = requiredText(value.venue, 160);
  const category = requiredText(value.category, 80);
  const startsAt = futureDate(value.startsAt);
  if (
    !code || !name || !venue || !category || !startsAt ||
    !isValidPrice(value.ticketPrice) || !isValidSeatCount(value.availableSeats)
  ) {
    return null;
  }
  return { code, name, venue, category, startsAt, ticketPrice: value.ticketPrice, availableSeats: value.availableSeats };
}

function parseUpdateInput(value: unknown): EventPatch | null {
  if (!isRecord(value)) return null;
  const patch: EventPatch = {};
  let fields = 0;

  if ("code" in value) {
    const code = normalizeCode(value.code);
    if (!code) return null;
    patch.code = code;
    fields += 1;
  }
  for (const field of ["name", "venue", "category"] as const) {
    if (field in value) {
      const maxLength = field === "category" ? 80 : 160;
      const text = requiredText(value[field], maxLength);
      if (!text) return null;
      patch[field] = text;
      fields += 1;
    }
  }
  if ("startsAt" in value) {
    const startsAt = futureDate(value.startsAt);
    if (!startsAt) return null;
    patch.startsAt = startsAt;
    fields += 1;
  }
  if ("ticketPrice" in value) {
    if (!isValidPrice(value.ticketPrice)) return null;
    patch.ticketPrice = value.ticketPrice;
    fields += 1;
  }
  if ("availableSeats" in value) {
    if (!isValidSeatCount(value.availableSeats)) return null;
    patch.availableSeats = value.availableSeats;
    fields += 1;
  }
  return fields > 0 ? patch : null;
}

function parseQueryString(query: Request["query"], key: string): { value?: string; invalid: boolean } {
  const raw = query[key];
  if (raw === undefined) return { invalid: false };
  if (typeof raw !== "string" || !raw.trim()) return { invalid: true };
  return { value: raw.trim(), invalid: false };
}

function parseQueryDate(value: string | undefined, endOfDay = false): Date | null | undefined {
  if (value === undefined) return undefined;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    if (date.toISOString().slice(0, 10) !== value) return null;
    if (endOfDay) date.setUTCHours(23, 59, 59, 999);
  }
  return date;
}

function parsePrice(value: string | undefined): number | null | undefined {
  if (value === undefined) return undefined;
  const price = Number(value);
  return Number.isFinite(price) && price >= 0 ? price : null;
}

function duplicateCodeError(error: unknown): boolean {
  return isRecord(error) && error.code === "P2002";
}

function missingRecordError(error: unknown): boolean {
  return isRecord(error) && error.code === "P2025";
}

function routeId(request: Request): string | null {
  const id = request.params.id;
  return typeof id === "string" && id.length > 0 ? id : null;
}

function isAdmin(request: Request, response: Response): boolean {
  if (!request.auth) {
    response.status(401).json({ error: "Authentication required" });
    return false;
  }
  if (request.auth.role !== "ADMIN") {
    response.status(403).json({ error: "Admin access required" });
    return false;
  }
  return true;
}

export function createEventHandlers(database: EventsDatabase) {
  async function list(_request: Request, response: Response) {
    try {
      const events = await database.event.findMany({
        where: { deletedAt: null, startsAt: { gt: new Date() } },
        orderBy: { startsAt: "asc" },
      });
      return response.status(200).json(events);
    } catch {
      return response.status(500).json({ error: "Unable to list events" });
    }
  }

  async function search(request: Request, response: Response) {
    const name = parseQueryString(request.query, "name");
    const venue = parseQueryString(request.query, "venue");
    const category = parseQueryString(request.query, "category");
    const dateFromRaw = parseQueryString(request.query, "dateFrom");
    const dateToRaw = parseQueryString(request.query, "dateTo");
    const minPriceRaw = parseQueryString(request.query, "minPrice");
    const maxPriceRaw = parseQueryString(request.query, "maxPrice");
    if ([name, venue, category, dateFromRaw, dateToRaw, minPriceRaw, maxPriceRaw].some((part) => part.invalid)) {
      return response.status(400).json({ error: "Invalid search filters" });
    }

    const dateFrom = parseQueryDate(dateFromRaw.value);
    const dateTo = parseQueryDate(dateToRaw.value, true);
    const minPrice = parsePrice(minPriceRaw.value);
    const maxPrice = parsePrice(maxPriceRaw.value);
    if (
      dateFrom === null || dateTo === null || minPrice === null || maxPrice === null ||
      (dateFrom && dateTo && dateFrom > dateTo) ||
      (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice)
    ) {
      return response.status(400).json({ error: "Invalid search range" });
    }

    const startsAt: NonNullable<EventWhere["startsAt"]> = { gt: new Date() };
    if (dateFrom) startsAt.gte = dateFrom;
    if (dateTo) startsAt.lte = dateTo;
    const where: EventWhere = { deletedAt: null, startsAt };
    if (name.value) where.name = { contains: name.value, mode: "insensitive" };
    if (venue.value) where.venue = { contains: venue.value, mode: "insensitive" };
    if (category.value) where.category = { equals: category.value, mode: "insensitive" };
    if (minPrice !== undefined || maxPrice !== undefined) {
      where.ticketPrice = {};
      if (minPrice !== undefined) where.ticketPrice.gte = minPrice;
      if (maxPrice !== undefined) where.ticketPrice.lte = maxPrice;
    }

    try {
      const events = await database.event.findMany({ where, orderBy: { startsAt: "asc" } });
      return response.status(200).json(events);
    } catch {
      return response.status(500).json({ error: "Unable to search events" });
    }
  }

  async function create(request: Request, response: Response) {
    if (!isAdmin(request, response)) return;
    const data = parseCreateInput(request.body);
    if (!data) return response.status(400).json({ error: "Invalid event data" });

    try {
      const existing = await database.event.findUnique({ where: { code: data.code } });
      if (existing) return response.status(409).json({ error: "Event code already exists" });
      const event = await database.event.create({ data });
      return response.status(201).json(event);
    } catch (error) {
      if (duplicateCodeError(error)) return response.status(409).json({ error: "Event code already exists" });
      return response.status(500).json({ error: "Unable to create event" });
    }
  }

  async function update(request: Request, response: Response) {
    if (!isAdmin(request, response)) return;
    const data = parseUpdateInput(request.body);
    if (!data) return response.status(400).json({ error: "Invalid event data" });
    const id = routeId(request);
    if (!id) return response.status(400).json({ error: "Invalid event ID" });

    try {
      const event = await database.event.findUnique({ where: { id } });
      if (!event || event.deletedAt) return response.status(404).json({ error: "Event not found" });
      if (data.code) {
        const duplicate = await database.event.findUnique({ where: { code: data.code } });
        if (duplicate && duplicate.id !== id) {
          return response.status(409).json({ error: "Event code already exists" });
        }
      }
      const updated = await database.event.update({ where: { id }, data });
      return response.status(200).json(updated);
    } catch (error) {
      if (duplicateCodeError(error)) return response.status(409).json({ error: "Event code already exists" });
      if (missingRecordError(error)) return response.status(404).json({ error: "Event not found" });
      return response.status(500).json({ error: "Unable to update event" });
    }
  }

  async function remove(request: Request, response: Response) {
    if (!isAdmin(request, response)) return;
    const id = routeId(request);
    if (!id) return response.status(400).json({ error: "Invalid event ID" });
    try {
      const event = await database.event.findUnique({ where: { id } });
      if (!event || event.deletedAt) return response.status(404).json({ error: "Event not found" });
      await database.event.update({ where: { id }, data: { deletedAt: new Date() } });
      return response.status(204).send();
    } catch (error) {
      if (missingRecordError(error)) return response.status(404).json({ error: "Event not found" });
      return response.status(500).json({ error: "Unable to delete event" });
    }
  }

  async function addSeats(request: Request, response: Response) {
    if (!isAdmin(request, response)) return;
    const id = routeId(request);
    if (!id) return response.status(400).json({ error: "Invalid event ID" });
    const seats = isRecord(request.body) ? request.body.seats : undefined;
    if (typeof seats !== "number" || !Number.isSafeInteger(seats) || seats < 1) {
      return response.status(400).json({ error: "Seats must be a whole number greater than zero" });
    }
    try {
      const existing = await database.event.findUnique({ where: { id } });
      if (!existing || existing.deletedAt) return response.status(404).json({ error: "Event not found" });
      const event = await database.event.update({
        where: { id },
        data: { availableSeats: { increment: seats } },
      });
      return response.status(200).json(event);
    } catch (error) {
      if (missingRecordError(error)) return response.status(404).json({ error: "Event not found" });
      return response.status(500).json({ error: "Unable to add seats" });
    }
  }

  return { list, search, create, update, remove, addSeats };
}
