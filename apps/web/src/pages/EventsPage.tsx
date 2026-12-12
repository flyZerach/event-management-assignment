import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useLocation } from "react-router-dom";
import EventCard from "../components/events/EventCard";
import EmptyState from "../components/events/EmptyState";
import ErrorState from "../components/events/ErrorState";
import EventFilters from "../components/events/EventFilters";
import LoadingState from "../components/events/LoadingState";
import { useAuth } from "../auth/AuthProvider";
import useCurrentTime from "../hooks/useCurrentTime";
import {
  ApiError,
  bookEvent,
  getEvents,
  type EventFilters as EventFilterValues,
  type EventRecord,
} from "../lib/api";

const EMPTY_FILTERS: EventFilterValues = {
  name: "",
  venue: "",
  category: "",
  dateFrom: "",
  dateTo: "",
  minPrice: "",
  maxPrice: "",
};

export default function EventsPage() {
  const { token } = useAuth();
  const location = useLocation();
  const now = useCurrentTime();
  const [filters, setFilters] = useState<EventFilterValues>(EMPTY_FILTERS);
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [bookingEventId, setBookingEventId] = useState<string | null>(null);
  const [bookingFeedback, setBookingFeedback] = useState<Record<string, { type: "success" | "error"; message: string }>>({});
  const routeNotice = (location.state as { notice?: string } | null)?.notice;

  const fetchEvents = useCallback(async (searchFilters: EventFilterValues) => {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      setEvents(await getEvents(searchFilters, token));
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.status === 401) return;
      setError(requestError instanceof Error ? requestError.message : "Could not load events.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void fetchEvents(EMPTY_FILTERS);
  }, [fetchEvents]);

  function handleFilterSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void fetchEvents(filters);
  }

  function handleFilterChange(key: keyof EventFilterValues, value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  function clearFilters() {
    setFilters(EMPTY_FILTERS);
    void fetchEvents(EMPTY_FILTERS);
  }

  async function handleBook(eventId: string, tickets: number) {
    if (!token || bookingEventId) return;
    setBookingEventId(eventId);
    setBookingFeedback((current) => {
      const next = { ...current };
      delete next[eventId];
      return next;
    });
    try {
      const booking = await bookEvent(eventId, tickets, token);
      setBookingFeedback((current) => ({
        ...current,
        [eventId]: { type: "success", message: `${booking.tickets} ${booking.tickets === 1 ? "ticket" : "tickets"} booked.` },
      }));
      try {
        setEvents(await getEvents(filters, token));
      } catch (refreshError) {
        if (refreshError instanceof ApiError && refreshError.status === 401) return;
        setBookingFeedback((current) => ({
          ...current,
          [eventId]: {
            type: "success",
            message: "Booking confirmed. Seat availability could not be refreshed; reload events to update it.",
          },
        }));
      }
    } catch (bookingError) {
      if (bookingError instanceof ApiError && bookingError.status === 401) return;
      setBookingFeedback((current) => ({
        ...current,
        [eventId]: { type: "error", message: bookingError instanceof Error ? bookingError.message : "Could not book tickets." },
      }));
    } finally {
      setBookingEventId(null);
    }
  }

  return (
    <main className="events-page">
      <section className="events-banner">
        <p className="section-kicker">The good stuff is out there</p>
        <h1>Find your next live moment.</h1>
        <p>A fresh list of events worth putting on the calendar.</p>
      </section>

      {routeNotice && <p className="notice-box access-notice" role="status">{routeNotice}</p>}

      <section className="events-section" aria-labelledby="events-title">
        <div className="events-heading">
          <div>
            <p className="section-kicker">Out in the world</p>
            <h2 id="events-title">Upcoming events</h2>
          </div>
          {!loading && <p className="result-count" aria-live="polite">{events.length} {events.length === 1 ? "event" : "events"}</p>}
        </div>

        <EventFilters
          loading={loading}
          onChange={handleFilterChange}
          onClear={clearFilters}
          onSubmit={handleFilterSubmit}
          value={filters}
        />

        {error && <p className="error-box events-error" role="alert">{error}</p>}
        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void fetchEvents(filters)} />
        ) : events.length === 0 ? (
          <EmptyState onClear={clearFilters} />
        ) : (
          <div className="events-grid" aria-live="polite">
            {events.map((event) => (
              <EventCard
                booking={bookingEventId === event.id}
                event={event}
                feedback={bookingFeedback[event.id]}
                key={event.id}
                now={now}
                submitting={Boolean(bookingEventId)}
                onBook={handleBook}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
