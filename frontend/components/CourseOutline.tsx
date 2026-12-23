"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { OutlineSection } from "@/lib/courses";
import { LESSON_KINDS } from "@/components/lesson-kinds";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** A course's sections and lesson titles, from Moodle (lib/moodle/contents.ts). */
export default function CourseOutline({ outline }: { outline: OutlineSection[] }) {
  const [open, setOpen] = useState(0);
  const total = outline.reduce((n, s) => n + s.items.length, 0);

  return (
    <div>
      <p className="text-xs text-slate-500 mb-4">
        {plural(outline.length, "section")} · {plural(total, "lesson")}
      </p>

      <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-200">
        {outline.map((section, idx) => {
          const expanded = open === idx;
          return (
            <div key={idx}>
              <button
                type="button"
                onClick={() => setOpen(expanded ? -1 : idx)}
                aria-expanded={expanded}
                className="w-full flex items-center justify-between px-5 py-4 bg-white hover:bg-slate-50 transition-colors text-left"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="text-xs font-bold text-slate-400 w-5 shrink-0">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <span className="text-sm font-semibold text-slate-800">{section.title}</span>
                  <span className="hidden sm:block text-xs text-slate-400 border border-slate-200 rounded-full px-2 py-0.5 shrink-0">
                    {plural(section.items.length, "lesson")}
                  </span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform shrink-0 ml-4 ${expanded ? "rotate-180" : ""}`}
                />
              </button>

              {expanded && (
                <ul className="divide-y divide-slate-100 bg-white">
                  {section.items.map((item, i) => {
                    const { label, Icon } = LESSON_KINDS[item.kind];
                    return (
                      <li key={i} className="flex items-center justify-between gap-4 px-5 py-3.5">
                        <span className="flex items-center gap-3 min-w-0">
                          <span className="w-7 h-7 bg-slate-100 rounded-full flex items-center justify-center shrink-0">
                            <Icon className="w-3.5 h-3.5 text-slate-500" aria-hidden />
                          </span>
                          <span className="text-xs text-slate-700 leading-snug truncate">{item.title}</span>
                        </span>
                        <span className="text-xs text-slate-400 shrink-0">{label}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
