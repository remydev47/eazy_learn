// Links to a course's pages, for server and client code. The slug is the course's
// Moodle short name. It's encoded, so a name with a space, "#", "?" or "%" still
// makes a working link (the setup guide asks for lowercase-with-hyphens names, which
// come out unchanged).

export const coursePath = (slug: string) => `/courses/${encodeURIComponent(slug)}`;
export const learnPath = (slug: string) => `/learn/${encodeURIComponent(slug)}`;
export const livePath = (slug: string) => `/live/${encodeURIComponent(slug)}`;
/** One lesson in the course player; `lesson` is a key from buildLessons(). */
export const lessonPath = (slug: string, lesson: string) =>
  `${learnPath(slug)}?lesson=${encodeURIComponent(lesson)}`;

/**
 * The Moodle short name from a `[slug]` route param. At request time (rendering on
 * demand, or refreshing a cached page) Next passes the segment still URL-encoded
 * ("no%20summary"); while prerendering from generateStaticParams it passes the value
 * as given ("no summary"). Decoding covers both. A prerendered value that isn't valid
 * percent-encoding ("100%-python") is taken as it is. (A request whose path holds a
 * malformed escape never gets here: Next answers it with a 500 itself.)
 */
export function slugFromParam(param: string): string {
  try {
    return decodeURIComponent(param);
  } catch {
    return param;
  }
}
