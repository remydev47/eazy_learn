/**
 * Shown at once while a dashboard page waits for Moodle (it can take seconds).
 * Mirrors the dashboard shell: a sidebar and a content area of cards. Dashboards are
 * behind login, so streaming's "always 200" status doesn't matter for search engines.
 */
export default function DashboardLoading() {
  return (
    <div className="min-h-screen flex bg-gray-50" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading your dashboard…</span>

      <aside className="hidden sm:flex w-52 shrink-0 bg-white border-r border-slate-100 flex-col">
        <div className="px-5 pt-5 pb-4 border-b border-slate-100">
          <span className="text-xl font-bold text-brand">{BRAND.name}</span>
        </div>
        <div className="p-4 space-y-3 animate-pulse">
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i} className="h-8 rounded-lg bg-slate-100" />
          ))}
        </div>
      </aside>

      <main className="flex-1 p-6 lg:p-8 animate-pulse">
        <div className="h-7 w-56 rounded-lg bg-slate-200 mb-2" />
        <div className="h-4 w-80 max-w-full rounded bg-slate-100 mb-8" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-24 rounded-xl bg-white border border-slate-100" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 h-72 rounded-xl bg-white border border-slate-100" />
          <div className="h-72 rounded-xl bg-white border border-slate-100" />
        </div>
      </main>
    </div>
  );
}import { BRAND } from "@/lib/brand";

