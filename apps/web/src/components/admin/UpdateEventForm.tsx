import { useState, type FormEvent } from "react";
import { useAuth } from "../../auth/AuthProvider";
import { ApiError, updateEvent, type EventRecord } from "../../lib/api";
import EventFormFields, { eventToFormValues, toEventInput, type EventFormValues } from "./EventFormFields";

export default function UpdateEventForm({
  event,
  onUpdated,
}: {
  event: EventRecord;
  onUpdated(event: EventRecord): void;
}) {
  const { token } = useAuth();
  const [values, setValues] = useState<EventFormValues>(() => eventToFormValues(event));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function updateValue(key: keyof EventFormValues, nextValue: string) {
    setValues((current) => ({ ...current, [key]: nextValue }));
    setError("");
    setSuccess("");
  }

  async function handleSubmit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    if (!token) return;
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      const updated = await updateEvent(event.id, toEventInput(values), token);
      setSuccess("Event details saved.");
      onUpdated(updated);
    } catch (submitError) {
      setError(submitError instanceof ApiError || submitError instanceof Error ? submitError.message : "Could not update event.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="admin-inline-form" onSubmit={handleSubmit}>
      <h4>Edit event</h4>
      {success && <p className="notice-box" role="status">{success}</p>}
      {error && <p className="error-box" role="alert">{error}</p>}
      <EventFormFields onChange={updateValue} prefix={`edit-${event.id}`} value={values} />
      <div className="admin-form-actions">
        <button className="button-primary" disabled={loading} type="submit">{loading ? "Saving…" : "Save changes"}</button>
      </div>
    </form>
  );
}
