export default function EmptyState({ onClear }: { onClear(): void }) {
  return (
    <div className="state-panel">
      <span className="empty-mark" aria-hidden="true">✳</span>
      <h3>No events match just yet</h3>
      <p>Try changing a filter, or clear them to see every upcoming event.</p>
      <button className="button-secondary" onClick={onClear} type="button">Show all events</button>
    </div>
  );
}
