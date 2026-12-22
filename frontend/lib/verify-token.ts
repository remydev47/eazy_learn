import 'server-only'
import { SignJWT, jwtVerify } from 'jose'

/**
 * Signing key for email-verification and password-reset links. Read on each call
 * (not at import) so a build without AUTH_SECRET still succeeds. In production a
 * missing AUTH_SECRET throws: signing fails and every link is rejected, instead of
 * using a guessable fallback anyone could forge links with.
 */
function secret(): Uint8Array {
  const value = process.env.AUTH_SECRET
  if (value) return new TextEncoder().encode(value)
  if (process.env.NODE_ENV === 'production') {
    throw new Error('AUTH_SECRET is not set: refusing to sign or verify email links')
  }
  return new TextEncoder().encode('dev-only-insecure-secret') // local development only
}

interface VerifyPayload {
  userId: number
  email: string
}

/** Sign a short-lived (24h) email-verification token. */
export async function signVerifyToken(payload: VerifyPayload): Promise<string> {
  return new SignJWT({ userId: payload.userId, email: payload.email, purpose: 'email-verify' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('24h')
    .sign(secret())
}

/** Verify a token; returns the payload or null if invalid/expired. */
export async function verifyVerifyToken(token: string): Promise<VerifyPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret())
    if (payload.purpose !== 'email-verify') return null
    return { userId: Number(payload.userId), email: String(payload.email) }
  } catch {
    return null
  }
}

/** Sign a short-lived (1h) password-reset token. */
export async function signResetToken(payload: VerifyPayload): Promise<string> {
  return new SignJWT({ userId: payload.userId, email: payload.email, purpose: 'password-reset' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(secret())
}

/** Verify a password-reset token; returns the payload or null if invalid/expired. */
export async function verifyResetToken(token: string): Promise<VerifyPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret())
    if (payload.purpose !== 'password-reset') return null
    return { userId: Number(payload.userId), email: String(payload.email) }
  } catch {
    return null
  }
}
