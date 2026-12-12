export default function ErrorState({ message, onRetry }: { message: string; onRetry(): void }) {
  return (
    <div className="state-panel state-error" role="alert">
      <h3>We couldn’t load the events</h3>
      <p>{message}</p>
      <button className="button-secondary" onClick={onRetry} type="button">Try again</button>
    </div>
  );
}
