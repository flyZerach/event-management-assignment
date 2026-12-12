import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import BookingCard from "../components/bookings/BookingCard";
import EmptyState from "../components/events/EmptyState";
import ErrorState from "../components/events/ErrorState";
import LoadingState from "../components/events/LoadingState";
import { useAuth } from "../auth/AuthProvider";
import useCurrentTime from "../hooks/useCurrentTime";
import { ApiError, cancelBooking, getMyBookings, type BookingRecord } from "../lib/api";

export default function BookingsPage() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const now = useCurrentTime();
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const loadBookings = useCallback(async (showLoading = true) => {
    if (!token) return;
    if (showLoading) setLoading(true);
    setError("");
    try {
      setBookings(await getMyBookings(token));
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.status === 401) return;
      setError(requestError instanceof Error ? requestError.message : "Could not load your bookings.");
    } finally {
      if (showLoading) setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  async function handleCancel(bookingId: string) {
    if (!token || cancellingId) return;
    setCancellingId(bookingId);
    setNotice("");
    setError("");
    try {
      const cancelled = await cancelBooking(bookingId, token);
      setNotice(`Booking for ${cancelled.event.name} cancelled. The seats are available again.`);
      await loadBookings(false);
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.status === 401) return;
      setError(requestError instanceof Error ? requestError.message : "Could not cancel this booking.");
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <main className="bookings-page">
      <section className="bookings-heading">
        <div>
          <p className="section-kicker">Your plans</p>
          <h1>My bookings</h1>
          <p>All the good things you’ve got coming up.</p>
        </div>
        <Link className="button-secondary" to="/events">Find an event</Link>
      </section>

      {notice && <p className="notice-box booking-notice" role="status">{notice}</p>}
      {loading ? (
        <LoadingState message="Loading your bookings…" />
      ) : error ? (
        <ErrorState title="We couldn’t load your bookings" message={error} onRetry={() => void loadBookings()} />
      ) : bookings.length === 0 ? (
        <EmptyState
          actionLabel="Explore events"
          message="When you book tickets, they’ll show up here."
          onClear={() => navigate("/events")}
          title="No bookings yet"
        />
      ) : (
        <div className="bookings-list" aria-live="polite">
          {bookings.map((booking) => (
            <BookingCard
              booking={booking}
              cancelling={cancellingId === booking.id}
              disableCancel={Boolean(cancellingId)}
              key={booking.id}
              now={now}
              onCancel={handleCancel}
            />
          ))}
        </div>
      )}
    </main>
  );
}
