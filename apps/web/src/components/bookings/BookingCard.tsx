import type { BookingRecord } from "../../lib/api";
import { formatEventDate, formatPrice } from "../../lib/format";

interface BookingCardProps {
  booking: BookingRecord;
  now: number;
  cancelling: boolean;
  disableCancel: boolean;
  onCancel(id: string): void;
}

export default function BookingCard({ booking, now, cancelling, disableCancel, onCancel }: BookingCardProps) {
  const canCancel = booking.status === "CONFIRMED" && new Date(booking.event.startsAt).getTime() > now;

  return (
    <article className="booking-card">
      <div className="booking-card-heading">
        <div>
          <p className="category-label">{booking.event.category}</p>
          <h3>{booking.event.name}</h3>
          <p className="event-venue">{booking.event.venue}</p>
        </div>
        <span className={`booking-status ${booking.status.toLowerCase()}`}>
          {booking.status === "CONFIRMED" ? "Confirmed" : "Cancelled"}
        </span>
      </div>
      <p className="booking-event-date">{formatEventDate(booking.event.startsAt)}</p>
      <div className="booking-details">
        <p><span>Tickets</span><strong>{booking.tickets}</strong></p>
        <p><span>Price per ticket</span><strong>{formatPrice(booking.ticketPriceAtBooking)}</strong></p>
        <p><span>Total paid</span><strong>{formatPrice(booking.totalPrice)}</strong></p>
      </div>
      <div className="booking-card-actions">
        {canCancel ? (
          <button
            className="button-secondary cancel-button"
            disabled={disableCancel}
            onClick={() => onCancel(booking.id)}
            type="button"
          >
            {cancelling ? "Cancelling…" : "Cancel booking"}
          </button>
        ) : booking.status === "CONFIRMED" ? (
          <p className="cancellation-note">Cancellation is closed because this event has started.</p>
        ) : null}
      </div>
    </article>
  );
}
