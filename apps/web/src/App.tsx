export default function App() {
  const apiUrl = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-20 text-white">
      <section className="mx-auto max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-violet-300">
          Event Booking
        </p>
        <h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-6xl">
          Find your next live moment.
        </h1>
        <p className="mt-5 max-w-xl text-lg text-slate-300">
          Your event discovery and ticket booking experience starts here.
        </p>
        <a
          className="mt-8 inline-flex rounded-lg bg-violet-500 px-5 py-3 font-semibold text-white transition hover:bg-violet-400"
          href={`${apiUrl}/api/health`}
          target="_blank"
          rel="noreferrer"
        >
          Check API
        </a>
      </section>
    </main>
  );
}
