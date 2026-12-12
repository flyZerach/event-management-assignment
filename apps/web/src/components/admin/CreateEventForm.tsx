import { useState, type FormEvent } from "react";
import { useAuth } from "../../auth/AuthProvider";
import { ApiError, createEvent, type EventRecord } from "../../lib/api";
import EventFormFields, { newEventFormValues, toEventInput, type EventFormValues } from "./EventFormFields";

export default function CreateEventForm({ onCreated }: { onCreated(event: EventRecord): void }) {
  const { token } = useAuth();
  const [values, setValues] = useState<EventFormValues>(newEventFormValues);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function updateValue(key: keyof EventFormValues, nextValue: string) {
    setValues((current) => ({ ...current, [key]: nextValue }));
    setError("");
    setSuccess("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      const created = await createEvent(toEventInput(values), token);
      setValues(newEventFormValues());
      setSuccess(`${created.name} was created.`);
      onCreated(created);
    } catch (submitError) {
      setError(submitError instanceof ApiError || submitError instanceof Error ? submitError.message : "Could not create event.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="admin-panel" aria-labelledby="create-event-title">
      <div className="admin-panel-heading">
        <div>
          <p className="section-kicker">New listing</p>
          <h2 id="create-event-title">Create an event</h2>
        </div>
      </div>
      {success && <p className="notice-box" role="status">{success}</p>}
      {error && <p className="error-box" role="alert">{error}</p>}
      <form className="admin-form" onSubmit={handleSubmit}>
        <EventFormFields onChange={updateValue} prefix="create-event" value={values} />
        <div className="admin-form-actions">
          <button className="button-primary" disabled={loading} type="submit">{loading ? "Creating…" : "Create event"}</button>
        </div>
      </form>
    </section>
  );
}
