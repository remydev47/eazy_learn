import type { UserRole } from './moodle/types'

/** Each role's dashboard home. Edge-safe (no server-only imports). */
export const ROLE_HOME: Record<UserRole, string> = {
  admin: '/dashboard/admin',
  instructor: '/dashboard/instructor',
  student: '/dashboard/student',
}
