import type { EventRecord } from "../../lib/api";

function formatEventDate(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Date to be announced";
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function formatPrice(value: string | number) {
  const price = Number(value);
  return Number.isFinite(price)
    ? price.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : String(value);
}

export default function EventCard({ event }: { event: EventRecord }) {
  const category = event.category.replace(/\b\w/g, (letter) => letter.toUpperCase());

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
        <p>{event.availableSeats === 0 ? "Sold out" : `${event.availableSeats} seats`}</p>
      </div>
    </article>
  );
}
