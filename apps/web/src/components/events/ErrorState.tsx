export default function ErrorState({
  title = "We couldn’t load the events",
  message,
  onRetry,
}: { title?: string; message: string; onRetry(): void }) {
  return (
    <div className="state-panel state-error" role="alert">
      <h3>{title}</h3>
      <p>{message}</p>
      <button className="button-secondary" onClick={onRetry} type="button">Try again</button>
    </div>
  );
}
