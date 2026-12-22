export type Level = "Beginner" | "Intermediate" | "Advanced";

/** A course as the public pages show it. Every field comes from Moodle or the pricing store. */
export interface CourseData {
  id: number;
  slug: string;
  title: string;
  /** The Moodle summary as plain text, cut to about 180 characters ("" when there's none). */
  shortDescription: string;
  /** The whole Moodle summary as plain text (the category when there's none). */
  overview: string;
  category: string;
  level: Level;
  /** Single-course price in BRAND.currency, from the pricing store. */
  price: number;
  /** Free to enrol (the pricing store's free list). */
  isFree: boolean;
  image: string;
  /** Names of the course's teachers (Moodle course contacts). */
  teachers: string[];
  moodleId: number;
}

/** What an item in a course outline is, for its icon and label. */
export type OutlineItemKind = "video" | "document" | "page" | "link" | "other";

/**
 * One section of a course's public outline: the titles of what a learner will find in
 * the course player, never the content itself.
 */
export interface OutlineSection {
  title: string;
  items: { title: string; kind: OutlineItemKind }[];
}
