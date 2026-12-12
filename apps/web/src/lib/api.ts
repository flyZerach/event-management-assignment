export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: "USER" | "ADMIN";
}

export interface EventRecord {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: string | number;
  availableSeats: number;
}

export interface EventInput {
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: number;
  availableSeats: number;
}

export interface BookingRecord {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  ticketPriceAtBooking: string | number;
  totalPrice: string | number;
  status: "CONFIRMED" | "CANCELLED";
  bookedAt: string;
  event: EventRecord;
}

export interface EventFilters {
  name: string;
  venue: string;
  category: string;
  dateFrom: string;
  dateTo: string;
  minPrice: string;
  maxPrice: string;
}

export interface ApiSession {
  user: SessionUser;
  token: string;
}

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:3000").replace(/\/$/, "");
let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, options: { method?: string; token?: string; body?: unknown } = {}): Promise<T> {
  const headers = new Headers({ Accept: "application/json" });
  if (options.body !== undefined) headers.set("Content-Type", "application/json");
  if (options.token) headers.set("Authorization", `Bearer ${options.token}`);

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError("Could not reach the event service. Check your connection and try again.", 0);
  }

  const payload: unknown = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    if (options.token && response.status === 401) unauthorizedHandler?.();
    const message =
      typeof payload === "object" && payload !== null && "error" in payload && typeof payload.error === "string"
        ? payload.error
        : "The request could not be completed. Please try again.";
    throw new ApiError(message, response.status);
  }
  return payload as T;
}

export function register(name: string, email: string, password: string) {
  return request<ApiSession>("/api/auth/register", {
    method: "POST",
    body: { name, email, password },
  });
}

export function login(email: string, password: string) {
  return request<ApiSession>("/api/auth/login", {
    method: "POST",
    body: { email, password },
  });
}

export function getEvents(filters: EventFilters, token: string) {
  const params = new URLSearchParams();
  for (const key of ["name", "venue", "category", "dateFrom", "dateTo", "minPrice", "maxPrice"] as const) {
    const value = filters[key].trim();
    if (value) params.set(key, value);
  }
  const path = params.size > 0 ? `/api/events/search?${params}` : "/api/events";
  return request<EventRecord[]>(path, { token });
}

export function createEvent(input: EventInput, token: string) {
  return request<EventRecord>("/api/events", { method: "POST", token, body: input });
}

export function updateEvent(eventId: string, input: EventInput, token: string) {
  return request<EventRecord>(`/api/events/${encodeURIComponent(eventId)}`, {
    method: "PUT",
    token,
    body: input,
  });
}

export function addEventSeats(eventId: string, seats: number, token: string) {
  return request<EventRecord>(`/api/events/${encodeURIComponent(eventId)}/add-seats`, {
    method: "POST",
    token,
    body: { seats },
  });
}

export function deleteEvent(eventId: string, token: string) {
  return request<null>(`/api/events/${encodeURIComponent(eventId)}`, { method: "DELETE", token });
}

export function bookEvent(eventId: string, tickets: number, token: string) {
  return request<BookingRecord>(`/api/events/${encodeURIComponent(eventId)}/book`, {
    method: "POST",
    token,
    body: { tickets },
  });
}

export function getMyBookings(token: string) {
  return request<BookingRecord[]>("/api/bookings/me", { token });
}

export function cancelBooking(bookingId: string, token: string) {
  return request<BookingRecord>(`/api/bookings/${encodeURIComponent(bookingId)}/cancel`, {
    method: "POST",
    token,
  });
}
