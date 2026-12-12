import { useState } from "react";
import AddSeatsForm from "./AddSeatsForm";
import UpdateEventForm from "./UpdateEventForm";
import type { EventRecord } from "../../lib/api";
import { formatEventDate, formatPrice } from "../../lib/format";

interface AdminEventCardProps {
  event: EventRecord;
  deleting: boolean;
  onUpdated(event: EventRecord): void;
  onDelete(eventId: string): Promise<void>;
}

export default function AdminEventCard({ event, deleting, onUpdated, onDelete }: AdminEventCardProps) {
  const [openForm, setOpenForm] = useState<"edit" | "seats" | null>(null);

  async function confirmDelete() {
    const confirmed = window.confirm(`Delete “${event.name}”? This action cannot be undone.`);
    if (confirmed) await onDelete(event.id);
  }

  return (
    <article className="admin-event-card">
      <div className="admin-event-summary">
        <div>
          <div className="admin-event-meta">
            <span className="category-label">{event.category}</span>
            <span className="event-code">{event.code}</span>
          </div>
          <h3>{event.name}</h3>
          <p className="admin-event-description">{event.venue} <span aria-hidden="true">·</span> {formatEventDate(event.startsAt)}</p>
          <p className="admin-event-inventory">{event.availableSeats} seats available <span aria-hidden="true">·</span> {formatPrice(event.ticketPrice)} per ticket</p>
        </div>
        <div className="admin-event-actions">
          <button
            aria-expanded={openForm === "edit"}
            className="button-secondary"
            onClick={() => setOpenForm(openForm === "edit" ? null : "edit")}
            type="button"
          >
            {openForm === "edit" ? "Close edit" : "Edit"}
          </button>
          <button
            aria-expanded={openForm === "seats"}
            className="button-secondary"
            onClick={() => setOpenForm(openForm === "seats" ? null : "seats")}
            type="button"
          >
            {openForm === "seats" ? "Close seats" : "Add seats"}
          </button>
          <button className="button-danger" disabled={deleting} onClick={() => void confirmDelete()} type="button">
            {deleting ? "Deleting…" : "Delete"}
          </button>
        </div>
      </div>
      {openForm === "edit" && (
        <UpdateEventForm
          event={event}
          onUpdated={(updated) => {
            onUpdated(updated);
            setOpenForm(null);
          }}
        />
      )}
      {openForm === "seats" && (
        <AddSeatsForm
          event={event}
          onUpdated={(updated) => {
            onUpdated(updated);
            setOpenForm(null);
          }}
        />
      )}
    </article>
  );
}
