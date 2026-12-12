import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <main className="not-found-page">
      <p className="section-kicker">That’s a quiet corner</p>
      <h1>Page not found</h1>
      <p>The page you’re looking for isn’t here.</p>
      <Link className="button-secondary" to="/">Go to Gather</Link>
    </main>
  );
}
