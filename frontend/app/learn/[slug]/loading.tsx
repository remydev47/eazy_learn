/**
 * Shown at once while the course player loads the course from Moodle.
 * Mirrors the player: a header bar, the lesson list and one lesson.
 */
export default function LearnLoading() {
  return (
    <div className="min-h-screen bg-slate-50" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading the course…</span>

      <header className="sticky top-0 z-20 bg-white border-b border-slate-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between animate-pulse">
          <div className="h-4 w-28 rounded bg-slate-100" />
          <div className="h-4 w-48 rounded bg-slate-200" />
          <div className="h-4 w-16 rounded bg-slate-100" />
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-8 grid gap-4 lg:gap-8 lg:grid-cols-[280px_minmax(0,1fr)] animate-pulse">
        <div className="rounded-xl bg-white border border-slate-100 p-4 space-y-3">
          <div className="h-4 w-1/2 rounded bg-slate-200" />
          <div className="hidden lg:block space-y-3">
            {Array.from({ length: 7 }, (_, i) => (
              <div key={i} className="h-4 w-5/6 rounded bg-slate-100" />
            ))}
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-100 p-5 sm:p-8 space-y-4">
          <div className="h-3 w-1/4 rounded bg-slate-100" />
          <div className="h-7 w-2/3 rounded-lg bg-slate-200" />
          <div className="h-4 w-full rounded bg-slate-100" />
          <div className="h-4 w-11/12 rounded bg-slate-100" />
          <div className="h-4 w-5/6 rounded bg-slate-100" />
          <div className="aspect-video w-full rounded-lg bg-slate-100" />
        </div>
      </div>
    </div>
  );
}
