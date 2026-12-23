"use client";

import { useMemo, useSyncExternalStore } from "react";

/**
 * Which lessons a learner has opened, kept in this browser only (localStorage), so the
 * player can offer "continue where you left off" and tick opened lessons. It's not
 * completion: Moodle doesn't know about it, and another device starts fresh.
 */
export interface LessonProgress {
  /** The lesson last chosen in the player, or null. */
  last: string | null;
  /** Every lesson opened on this device. */
  viewed: string[];
}

const EMPTY: LessonProgress = { last: null, viewed: [] };
const storageKey = (courseId: number) => `kodeclass:learn:${courseId}`;
const listeners = new Set<() => void>();

function parse(raw: string | null): LessonProgress {
  if (!raw) return EMPTY;
  try {
    const v = JSON.parse(raw) as Partial<LessonProgress>;
    return {
      last: typeof v.last === "string" ? v.last : null,
      viewed: Array.isArray(v.viewed) ? v.viewed.filter((k): k is string => typeof k === "string") : [],
    };
  } catch {
    return EMPTY;
  }
}

function readRaw(courseId: number): string | null {
  try {
    return window.localStorage.getItem(storageKey(courseId));
  } catch {
    return null; // storage blocked (private mode, browser settings)
  }
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange); // other tabs
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Note that a lesson was opened; `chosen` also makes it the one to resume. */
export function recordLessonView(courseId: number, key: string, chosen: boolean) {
  const current = parse(readRaw(courseId));
  const next: LessonProgress = {
    last: chosen ? key : current.last,
    viewed: current.viewed.includes(key) ? current.viewed : [...current.viewed, key],
  };
  if (next.last === current.last && next.viewed === current.viewed) return;
  try {
    window.localStorage.setItem(storageKey(courseId), JSON.stringify(next));
  } catch {
    return;
  }
  listeners.forEach((l) => l());
}

/**
 * The learner's progress in a course, or null while rendering on the server and during
 * hydration (the server can't see this browser's storage), so the first render matches.
 */
export function useLessonProgress(courseId: number): LessonProgress | null {
  const raw = useSyncExternalStore(
    subscribe,
    () => readRaw(courseId) ?? "",
    () => null,
  );
  return useMemo(() => (raw === null ? null : parse(raw)), [raw]);
}
