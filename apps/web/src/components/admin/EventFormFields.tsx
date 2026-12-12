import type { EventInput, EventRecord } from "../../lib/api";

export interface EventFormValues {
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: string;
  availableSeats: string;
}

function toLocalDateTime(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function newEventFormValues(): EventFormValues {
  return {
    code: "",
    name: "",
    venue: "",
    category: "",
    startsAt: toLocalDateTime(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)),
    ticketPrice: "0",
    availableSeats: "0",
  };
}

export function eventToFormValues(event: EventRecord): EventFormValues {
  return {
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: toLocalDateTime(new Date(event.startsAt)),
    ticketPrice: String(event.ticketPrice),
    availableSeats: String(event.availableSeats),
  };
}

export function toEventInput(values: EventFormValues): EventInput {
  return {
    code: values.code.trim(),
    name: values.name.trim(),
    venue: values.venue.trim(),
    category: values.category.trim(),
    startsAt: new Date(values.startsAt).toISOString(),
    ticketPrice: Number(values.ticketPrice),
    availableSeats: Number(values.availableSeats),
  };
}

export default function EventFormFields({
  prefix,
  value,
  onChange,
}: {
  prefix: string;
  value: EventFormValues;
  onChange(key: keyof EventFormValues, nextValue: string): void;
}) {
  const fieldId = (key: keyof EventFormValues) => `${prefix}-${key}`;
  const currentLocalDateTime = toLocalDateTime(new Date());

  return (
    <div className="admin-form-grid">
      <div className="form-field">
        <label htmlFor={fieldId("code")}>Event code</label>
        <input id={fieldId("code")} maxLength={32} onChange={(event) => onChange("code", event.target.value)} required value={value.code} />
      </div>
      <div className="form-field">
        <label htmlFor={fieldId("name")}>Event name</label>
        <input id={fieldId("name")} maxLength={160} onChange={(event) => onChange("name", event.target.value)} required value={value.name} />
      </div>
      <div className="form-field">
        <label htmlFor={fieldId("venue")}>Venue</label>
        <input id={fieldId("venue")} maxLength={160} onChange={(event) => onChange("venue", event.target.value)} required value={value.venue} />
      </div>
      <div className="form-field">
        <label htmlFor={fieldId("category")}>Category</label>
        <input id={fieldId("category")} list={`${prefix}-categories`} maxLength={80} onChange={(event) => onChange("category", event.target.value)} required value={value.category} />
        <datalist id={`${prefix}-categories`}>
          <option value="concert" />
          <option value="conference" />
          <option value="sports" />
          <option value="theatre" />
        </datalist>
      </div>
      <div className="form-field">
        <label htmlFor={fieldId("startsAt")}>Date and time</label>
        <input id={fieldId("startsAt")} min={currentLocalDateTime} onChange={(event) => onChange("startsAt", event.target.value)} required type="datetime-local" value={value.startsAt} />
      </div>
      <div className="form-field">
        <label htmlFor={fieldId("ticketPrice")}>Ticket price</label>
        <input id={fieldId("ticketPrice")} min="0" onChange={(event) => onChange("ticketPrice", event.target.value)} required step="0.01" type="number" value={value.ticketPrice} />
      </div>
      <div className="form-field">
        <label htmlFor={fieldId("availableSeats")}>Available seats</label>
        <input id={fieldId("availableSeats")} min="0" onChange={(event) => onChange("availableSeats", event.target.value)} required step="1" type="number" value={value.availableSeats} />
      </div>
    </div>
  );
}
