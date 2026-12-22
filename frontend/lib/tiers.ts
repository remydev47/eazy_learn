import type { Level } from "./courses";

export type TierId = "beginner" | "intermediate" | "advanced";

export interface TierPlan {
  id: TierId;
  name: string;
  level: Level; // matches CourseData.level
  tagline: string;
  highlight?: boolean;
}

/**
 * The three tiers (levels). Buying a tier enrols the student in EVERY course of that
 * level. Prices aren't here: they live in the pricing store (lib/pricing.ts, edited at
 * /dashboard/admin/pricing) and are charged server-side from there.
 */
export const TIERS: TierPlan[] = [
  {
    id: "beginner",
    name: "Beginner",
    level: "Beginner",
    tagline: "Access to all Beginner courses.",
  },
  {
    id: "intermediate",
    name: "Intermediate",
    level: "Intermediate",
    tagline: "Access to all Intermediate courses.",
    highlight: true,
  },
  {
    id: "advanced",
    name: "Advanced",
    level: "Advanced",
    tagline: "Access to all Advanced courses.",
  },
];

export function getTierById(id: string): TierPlan | undefined {
  return TIERS.find((t) => t.id === id);
}

/** Map a course's Level to its tier plan (for the "buy this tier" CTA on a course page). */
export function getTierByLevel(level: Level): TierPlan | undefined {
  return TIERS.find((t) => t.level === level);
}
