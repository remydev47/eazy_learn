"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown } from "lucide-react";
import { lessonPath } from "@/lib/course-links";
import { LESSON_KINDS } from "@/components/lesson-kinds";
import type { OutlineItemKind } from "@/lib/courses";
import { recordLessonView, useLessonProgress } from "./lesson-progress";

export interface NavSection {
  title: string;
  lessons: { key: string; title: string; kind: OutlineItemKind }[];
}

/**
 * The course player's list of lessons: a column beside the lesson on wide screens, a
 * "Course content" panel that opens above it on phones. Notes the lesson as opened on
 * this device and ticks the ones opened before (lesson-progress.ts).
 */
export default function LessonNav({
  courseId,
  slug,
  sections,
  current,
  chosen,
}: {
  courseId: number;
  slug: string;
  sections: NavSection[];
  /** The key of the lesson on screen. */
  current: string;
  /** True when the learner picked it (the URL names it), so it's the one to resume. */
  chosen: boolean;
}) {
  const [open, setOpen] = useState(false);
  const progress = useLessonProgress(courseId);

  useEffect(() => {
    recordLessonView(courseId, current, chosen);
  }, [courseId, current, chosen]);

  const all = sections.flatMap((s) => s.lessons);
  const position = all.findIndex((l) => l.key === current) + 1;
  const viewed = new Set(progress?.viewed ?? []);

  return (
    <nav
      aria-label="Course content"
      className="bg-white border border-slate-200 rounded-xl lg:sticky lg:top-20 lg:self-start lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto"
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="lesson-list"
        className="lg:hidden w-full flex items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <span>
          <span className="block text-sm font-semibold text-slate-900">Course content</span>
          <span className="block text-xs text-slate-500">
            Lesson {position} of {all.length}
          </span>
        </span>
        <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>

      <div id="lesson-list" className={`${open ? "block" : "hidden"} lg:block border-t border-slate-100 lg:border-t-0`}>
        <p className="hidden lg:block px-4 pt-4 text-xs font-semibold uppercase tracking-wide text-slate-400">
          Course content
        </p>
        {sections.map((s, i) => (
          <div key={i} className="pt-3">
            <p className="px-4 pb-1 text-xs font-semibold text-slate-500">{s.title}</p>
            <ul>
              {s.lessons.map((l) => {
                const { label, Icon } = LESSON_KINDS[l.kind];
                const isCurrent = l.key === current;
                return (
                  <li key={l.key}>
                    <Link
                      href={lessonPath(slug, l.key)}
                      onClick={() => setOpen(false)}
                      aria-current={isCurrent ? "page" : undefined}
                      className={`flex items-start gap-2.5 px-4 py-2 text-sm border-l-2 transition-colors ${
                        isCurrent
                          ? "border-brand bg-brand-light text-brand font-semibold"
                          : "border-transparent text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <Icon className="w-4 h-4 mt-0.5 shrink-0" aria-hidden />
                      <span className="sr-only">{label}: </span>
                      <span className="flex-1 min-w-0 leading-snug break-words">{l.title}</span>
                      {viewed.has(l.key) && (
                        <>
                          <Check className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" aria-hidden />
                          <span className="sr-only"> (opened)</span>
                        </>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        <p className="px-4 pt-3 pb-4 text-xs text-slate-400">
          A tick marks a lesson you&apos;ve opened on this device.
        </p>
      </div>
    </nav>
  );
}
