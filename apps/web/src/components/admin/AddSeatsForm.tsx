import { useState, type FormEvent } from "react";
import { useAuth } from "../../auth/AuthProvider";
import { addEventSeats, ApiError, type EventRecord } from "../../lib/api";

export default function AddSeatsForm({
  event,
  onUpdated,
}: {
  event: EventRecord;
  onUpdated(event: EventRecord): void;
}) {
  const { token } = useAuth();
  const [seats, setSeats] = useState("10");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    if (!token) return;
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      const updated = await addEventSeats(event.id, Number(seats), token);
      setSuccess(`${seats} seats added.`);
      onUpdated(updated);
    } catch (submitError) {
      setError(submitError instanceof ApiError || submitError instanceof Error ? submitError.message : "Could not add seats.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="admin-inline-form seats-form" onSubmit={handleSubmit}>
      <h4>Add seats</h4>
      {success && <p className="notice-box" role="status">{success}</p>}
      {error && <p className="error-box" role="alert">{error}</p>}
      <div className="form-field seats-field">
        <label htmlFor={`seats-${event.id}`}>Number of seats to add</label>
        <input id={`seats-${event.id}`} min="1" onChange={(change) => { setSeats(change.target.value); setError(""); setSuccess(""); }} required step="1" type="number" value={seats} />
      </div>
      <div className="admin-form-actions">
        <button className="button-primary" disabled={loading} type="submit">{loading ? "Adding…" : "Add seats"}</button>
      </div>
    </form>
  );
}
