import { FlaskConical } from "lucide-react";

/**
 * Marks a dashboard page whose content is made up: it isn't connected to Moodle yet.
 * Fixed to the corner of the screen, so it fits every page layout and stays in view
 * while scrolling. Take it off a page once the page shows real data.
 */
export default function SampleDataBanner({ form = false }: { form?: boolean }) {
  return (
    <div
      role="note"
      className="fixed bottom-4 right-4 z-50 max-w-xs flex gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 shadow-lg"
    >
      <FlaskConical className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" aria-hidden />
      <p>
        <strong className="font-semibold">Sample data.</strong> This page isn&apos;t connected to
        Moodle yet: the names and figures are examples
        {form ? ", and changes here aren't saved." : "."}
      </p>
    </div>
  );
}

/** A small "Sample data" label for one made-up block on an otherwise live page. */
export function SampleDataTag() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
      <FlaskConical className="w-3 h-3" aria-hidden />
      Sample data
    </span>
  );
}
