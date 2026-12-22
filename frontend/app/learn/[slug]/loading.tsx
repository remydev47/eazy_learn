/**
 * Shown at once while the course player loads the course from Moodle.
 * Mirrors the player: a header bar and a column of lesson sections.
 */
export default function LearnLoading() {
  return (
    <div className="min-h-screen bg-slate-50" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading the course…</span>

      <header className="sticky top-0 z-10 bg-white border-b border-slate-100">
        <div className="max-w-4xl mx-auto px-6 h-14 flex items-center justify-between animate-pulse">
          <div className="h-4 w-28 rounded bg-slate-100" />
          <div className="h-4 w-48 rounded bg-slate-200" />
          <div className="h-4 w-16 rounded bg-slate-100" />
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8 space-y-4 animate-pulse">
        <div className="h-8 w-2/3 rounded-lg bg-slate-200" />
        <div className="h-4 w-1/2 rounded bg-slate-100 mb-4" />
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="rounded-xl bg-white border border-slate-100 p-5 space-y-3">
            <div className="h-5 w-1/3 rounded bg-slate-200" />
            <div className="h-4 w-full rounded bg-slate-100" />
            <div className="h-4 w-5/6 rounded bg-slate-100" />
          </div>
        ))}
      </main>
    </div>
  );
}
