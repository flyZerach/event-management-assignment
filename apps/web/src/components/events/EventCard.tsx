import { useState } from "react";
import type { EventRecord } from "../../lib/api";
import { formatEventDate, formatPrice } from "../../lib/format";

interface EventCardProps {
  event: EventRecord;
  now: number;
  booking: boolean;
  submitting: boolean;
  feedback?: { type: "success" | "error"; message: string };
  onBook(eventId: string, tickets: number): void;
}

export default function EventCard({ event, now, booking, submitting, feedback, onBook }: EventCardProps) {
  const [tickets, setTickets] = useState(1);
  const category = event.category.replace(/\b\w/g, (letter) => letter.toUpperCase());
  const hasStarted = new Date(event.startsAt).getTime() <= now;
  const soldOut = event.availableSeats <= 0;
  const cannotBook = submitting || hasStarted || soldOut || !Number.isSafeInteger(tickets) || tickets < 1 || tickets > event.availableSeats;

  return (
    <article className="event-card">
      <div className="event-card-meta">
        <span className="category-label">{category}</span>
        <span className="event-code">{event.code}</span>
      </div>
      <h3>{event.name}</h3>
      <p className="event-venue">{event.venue}</p>
      <p className="event-date">{formatEventDate(event.startsAt)}</p>
      <div className="event-card-bottom">
        <p>Ticket <strong>{formatPrice(event.ticketPrice)}</strong></p>
        <p>{soldOut ? "Sold out" : `${event.availableSeats} seats`}</p>
      </div>
      <div className="event-booking-controls">
        <div className="form-field ticket-quantity">
          <label htmlFor={`ticket-count-${event.id}`}>Tickets</label>
          <input
            aria-label={`Tickets to book for ${event.name}`}
            disabled={submitting || hasStarted || soldOut}
            id={`ticket-count-${event.id}`}
            max={event.availableSeats}
            min={1}
            onChange={(change) => setTickets(Number(change.target.value))}
            type="number"
            value={tickets}
          />
        </div>
        <button
          className="button-primary book-button"
          disabled={cannotBook}
          onClick={() => onBook(event.id, tickets)}
          type="button"
        >
          {booking ? "Booking…" : hasStarted ? "Event started" : soldOut ? "Sold out" : "Book"}
        </button>
      </div>
      {feedback && <p className={`booking-feedback ${feedback.type}`} role={feedback.type === "error" ? "alert" : "status"}>{feedback.message}</p>}
    </article>
  );
}
