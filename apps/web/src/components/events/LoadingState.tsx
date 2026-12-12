export default function LoadingState({ message = "Loading events…" }: { message?: string }) {
  return <div className="state-panel" role="status" aria-live="polite"><span className="loading-mark" aria-hidden="true" />{message}</div>;
}
