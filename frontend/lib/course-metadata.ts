// Display defaults for the courses the demo seed creates (infra/moodle/seed-full-catalog.sh),
// keyed by course shortname, and a stock picture for courses without an uploaded image.
// Everything a visitor reads about a course (title, summary, level, price, outline,
// teachers) comes from Moodle and the pricing store; nothing here is shown as a fact.

import type { Level } from "./courses";

type Tier = "beginner" | "intermediate" | "advanced";

export interface CourseMetadata {
  /** Used only when the course's Moodle category isn't Beginner, Intermediate or Advanced. */
  level: Level;
  /** Topical label for the seeded courses, whose Moodle category is their level. */
  category: string;
  /** Stock picture for a course without an uploaded image. */
  image: string;
}

// Must name files that exist in public/assets (a wrong name shows a broken thumbnail).
const FALLBACK_IMAGES = [
  "/assets/less2.webp",
  "/assets/less3.webp",
  "/assets/less4.webp",
  "/assets/less5.avif",
  "/assets/less6.avif",
  "/assets/less7.avif",
  "/assets/less8.avif",
  "/assets/less9.webp",
  "/assets/less10.webp",
];

// Keyed by course shortname (matches the seed in infra/moodle/seed-full-catalog.sh).
const COURSE_METADATA: Record<string, { tier: Tier; category: string; imageIdx: number }> = {
  // Beginner
  "intro-web-development":     { tier: "beginner",     category: "Web Dev",         imageIdx: 1 },
  "intro-computers":           { tier: "beginner",     category: "Foundations",     imageIdx: 0 },
  "intro-graphics":            { tier: "beginner",     category: "Design",          imageIdx: 2 },

  // Intermediate
  "intro-apis":                { tier: "intermediate", category: "Web Dev",         imageIdx: 3 },
  "intro-software-development":{ tier: "intermediate", category: "Programming",     imageIdx: 4 },
  "intro-linux-servers":       { tier: "intermediate", category: "DevOps",          imageIdx: 5 },
  "intro-databases":           { tier: "intermediate", category: "Data",            imageIdx: 6 },
  "intro-python":              { tier: "intermediate", category: "Programming",     imageIdx: 7 },

  // Advanced
  "intro-project-management":  { tier: "advanced",     category: "Leadership",      imageIdx: 8 },
  "intro-aws":                 { tier: "advanced",     category: "Cloud",           imageIdx: 0 },
  "intro-testing":             { tier: "advanced",     category: "Engineering",     imageIdx: 1 },
  "intro-cybersecurity":       { tier: "advanced",     category: "Security",        imageIdx: 2 },
  "intro-genai-ml":            { tier: "advanced",     category: "AI / ML",         imageIdx: 3 },
};

const TIER_LEVEL: Record<Tier, Level> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

/** Display defaults for a course by its Moodle shortname (Intermediate, "General" when unknown). */
export function getCourseMetadata(shortname: string): CourseMetadata {
  const meta = COURSE_METADATA[shortname];
  return {
    level: TIER_LEVEL[meta?.tier ?? "intermediate"],
    category: meta?.category ?? "General",
    image: FALLBACK_IMAGES[(meta?.imageIdx ?? 0) % FALLBACK_IMAGES.length],
  };
}

/** The seeded courses' shortnames: their category label above wins over the Moodle category. */
export const KNOWN_SHORTNAMES = Object.keys(COURSE_METADATA);
