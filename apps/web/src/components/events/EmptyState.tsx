export default function EmptyState({
  title = "No events match just yet",
  message = "Try changing a filter, or clear them to see every upcoming event.",
  actionLabel = "Show all events",
  onClear,
}: { title?: string; message?: string; actionLabel?: string; onClear(): void }) {
  return (
    <div className="state-panel">
      <span className="empty-mark" aria-hidden="true">✳</span>
      <h3>{title}</h3>
      <p>{message}</p>
      <button className="button-secondary" onClick={onClear} type="button">{actionLabel}</button>
    </div>
  );
}
