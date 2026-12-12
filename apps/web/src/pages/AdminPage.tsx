import { useCallback, useEffect, useState } from "react";
import AdminEventCard from "../components/admin/AdminEventCard";
import CreateEventForm from "../components/admin/CreateEventForm";
import EmptyState from "../components/events/EmptyState";
import ErrorState from "../components/events/ErrorState";
import LoadingState from "../components/events/LoadingState";
import { useAuth } from "../auth/AuthProvider";
import { ApiError, deleteEvent, getEvents, type EventFilters, type EventRecord } from "../lib/api";

const ALL_EVENTS: EventFilters = {
  name: "",
  venue: "",
  category: "",
  dateFrom: "",
  dateTo: "",
  minPrice: "",
  maxPrice: "",
};

export default function AdminPage() {
  const { token } = useAuth();
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadEvents = useCallback(async (showLoading = true) => {
    if (!token) return;
    if (showLoading) setLoading(true);
    setError("");
    try {
      setEvents(await getEvents(ALL_EVENTS, token));
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.status === 401) return;
      setError(requestError instanceof Error ? requestError.message : "Could not load events.");
    } finally {
      if (showLoading) setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  function upsertEvent(updated: EventRecord) {
    setEvents((current) => {
      const found = current.some((event) => event.id === updated.id);
      const next = found
        ? current.map((event) => event.id === updated.id ? updated : event)
        : [...current, updated];
      return next.sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
    });
    setNotice("");
    setError("");
  }

  async function handleDelete(eventId: string) {
    if (!token) return;
    setDeletingId(eventId);
    setError("");
    setNotice("");
    try {
      await deleteEvent(eventId, token);
      setEvents((current) => current.filter((event) => event.id !== eventId));
      setNotice("Event deleted.");
    } catch (deleteError) {
      if (deleteError instanceof ApiError && deleteError.status === 401) return;
      setError(deleteError instanceof Error ? deleteError.message : "Could not delete event.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <main className="admin-page">
      <section className="admin-heading">
        <p className="section-kicker">Venue operations</p>
        <h1>Admin area</h1>
        <p>Create events, keep details current, and manage ticket inventory.</p>
      </section>

      {notice && <p className="notice-box admin-notice" role="status">{notice}</p>}
      {error && <p className="error-box admin-error" role="alert">{error}</p>}

      <CreateEventForm onCreated={upsertEvent} />

      <section className="admin-manage-section" aria-labelledby="manage-events-title">
        <div className="admin-section-heading">
          <div>
            <p className="section-kicker">Your listings</p>
            <h2 id="manage-events-title">Manage events</h2>
          </div>
          {!loading && <p className="result-count" aria-live="polite">{events.length} upcoming {events.length === 1 ? "event" : "events"}</p>}
        </div>

        {loading ? (
          <LoadingState message="Loading events…" />
        ) : error && events.length === 0 ? (
          <ErrorState title="We couldn’t load your events" message={error} onRetry={() => void loadEvents()} />
        ) : events.length === 0 ? (
          <EmptyState
            actionLabel="Back to top"
            message="Create your first event using the form above."
            onClear={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            title="No upcoming events"
          />
        ) : (
          <div className="admin-event-list">
            {events.map((event) => (
              <AdminEventCard
                deleting={deletingId === event.id}
                event={event}
                key={event.id}
                onDelete={handleDelete}
                onUpdated={upsertEvent}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
