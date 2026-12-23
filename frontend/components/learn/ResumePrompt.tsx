"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { lessonPath } from "@/lib/course-links";
import { useLessonProgress } from "./lesson-progress";

/**
 * "Continue where you left off", when the player opens on its first lesson and the
 * learner last chose another one on this device. Shows nothing until the browser's
 * storage has been read.
 */
export default function ResumePrompt({
  courseId,
  slug,
  lessons,
  current,
}: {
  courseId: number;
  slug: string;
  lessons: { key: string; title: string }[];
  current: string;
}) {
  const progress = useLessonProgress(courseId);
  const last = progress?.last;
  const lesson = last && last !== current ? lessons.find((l) => l.key === last) : undefined;
  if (!lesson) return null;

  return (
    <Link
      href={lessonPath(slug, lesson.key)}
      className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-brand/30 bg-brand-light px-4 py-3 text-sm text-slate-800 hover:border-brand transition-colors"
    >
      <span className="min-w-0">
        Continue where you left off: <strong className="font-semibold">{lesson.title}</strong>
      </span>
      <ArrowRight className="w-4 h-4 shrink-0 text-brand" aria-hidden />
    </Link>
  );
}
