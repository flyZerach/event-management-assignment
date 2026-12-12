import { useCallback, useEffect, useState, type FormEvent } from "react";
import EventCard from "../components/events/EventCard";
import EmptyState from "../components/events/EmptyState";
import ErrorState from "../components/events/ErrorState";
import EventFilters from "../components/events/EventFilters";
import LoadingState from "../components/events/LoadingState";
import { useAuth } from "../auth/AuthProvider";
import { ApiError, getEvents, type EventFilters as EventFilterValues, type EventRecord } from "../lib/api";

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
  const [filters, setFilters] = useState<EventFilterValues>(EMPTY_FILTERS);
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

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

  return (
    <main className="events-page">
      <section className="events-banner">
        <p className="section-kicker">The good stuff is out there</p>
        <h1>Find your next live moment.</h1>
        <p>A fresh list of events worth putting on the calendar.</p>
      </section>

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
            {events.map((event) => <EventCard event={event} key={event.id} />)}
          </div>
        )}
      </section>
    </main>
  );
}
