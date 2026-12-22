import 'server-only'
import crypto from 'crypto'

/**
 * Deterministic, hard-to-guess Jitsi room name for a course. Same course → same room
 * (so a cohort always meets in the same place), but the hash suffix keeps the URL
 * unguessable. Access is further gated by login + enrolment on the /live page.
 * (For stronger control later, self-host Jitsi with JWT auth.)
 *
 * The readable part keeps letters, digits, "_", "." and "-", and turns anything else
 * into "-", so a short name with a space or "#" still makes a valid room URL. Names
 * made of those characters (lowercase with hyphens is what the setup guide asks for)
 * keep the room they always had. The hash is of the real short name, so two names
 * that tidy up alike still get different rooms.
 */
export function roomForCourse(slug: string): string {
  const salt = process.env.AUTH_SECRET || 'kodeclass'
  const hash = crypto.createHash('sha256').update(`${slug}:${salt}`).digest('hex').slice(0, 12)
  return `KodeClass-${slug.replace(/[^\w.-]+/g, '-')}-${hash}`
}

export const JITSI_DOMAIN = 'meet.jit.si'
