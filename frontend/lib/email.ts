import 'server-only'
import nodemailer from 'nodemailer'

const GMAIL_USER = process.env.GMAIL_USER
const GMAIL_APP_PASSWORD = process.env.GMAIL_APP_PASSWORD

function transporter() {
  if (!GMAIL_USER || !GMAIL_APP_PASSWORD) {
    throw new Error('GMAIL_USER / GMAIL_APP_PASSWORD not configured')
  }
  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD },
  })
}

const FROM = `KodeClass <${GMAIL_USER}>`

/** Escape text for an HTML body or attribute. Every user-supplied value goes through this. */
function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Single-line text for headers like Subject (no CR/LF), trimmed to a sane length. */
function oneLine(value: string, max = 120): string {
  return value.replace(/[\r\n]+/g, ' ').trim().slice(0, max)
}

export async function sendVerificationEmail(to: string, rawFirstName: string, rawVerifyUrl: string) {
  const firstName = esc(rawFirstName)
  const verifyUrl = esc(rawVerifyUrl)
  const html = `
    <div style="font-family:system-ui,Arial,sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
      <h2 style="color:#1A6EF5">Welcome to KodeClass, ${firstName}!</h2>
      <p>Confirm your email to activate your account and start learning.</p>
      <p style="margin:28px 0">
        <a href="${verifyUrl}" style="background:#1A6EF5;color:#fff;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600;display:inline-block">
          Verify my email
        </a>
      </p>
      <p style="color:#64748b;font-size:13px">Or paste this link into your browser:<br>${verifyUrl}</p>
      <p style="color:#94a3b8;font-size:12px;margin-top:24px">This link expires in 24 hours. If you didn't sign up, ignore this email.</p>
    </div>`
  await transporter().sendMail({
    from: FROM,
    to,
    subject: 'Verify your KodeClass email',
    text: `Welcome to KodeClass, ${oneLine(rawFirstName)}! Verify your email: ${rawVerifyUrl}`,
    html,
  })
}

export async function sendPasswordResetEmail(to: string, rawFirstName: string, rawResetUrl: string) {
  const firstName = esc(rawFirstName)
  const resetUrl = esc(rawResetUrl)
  const html = `
    <div style="font-family:system-ui,Arial,sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
      <h2 style="color:#1A6EF5">Reset your KodeClass password</h2>
      <p>Hi ${firstName}, we received a request to reset your password. Click below to choose a new one.</p>
      <p style="margin:28px 0">
        <a href="${resetUrl}" style="background:#1A6EF5;color:#fff;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600;display:inline-block">
          Reset my password
        </a>
      </p>
      <p style="color:#64748b;font-size:13px">Or paste this link into your browser:<br>${resetUrl}</p>
      <p style="color:#94a3b8;font-size:12px;margin-top:24px">This link expires in 1 hour. If you didn't request this, you can safely ignore this email — your password won't change.</p>
    </div>`
  await transporter().sendMail({
    from: FROM,
    to,
    subject: 'Reset your KodeClass password',
    text: `Reset your KodeClass password: ${rawResetUrl} (expires in 1 hour). If you didn't request this, ignore this email.`,
    html,
  })
}

/** Deliver a contact-form submission to the KodeClass inbox. */
export async function sendContactEmail(params: {
  name: string
  email: string
  topic?: string
  message: string
}) {
  const to = process.env.CONTACT_EMAIL || GMAIL_USER
  await transporter().sendMail({
    from: FROM,
    to,
    replyTo: params.email, // validated as a plain address by /api/contact
    subject: `[KodeClass Contact] ${oneLine(params.topic || 'Enquiry', 60)} — ${oneLine(params.name, 60)}`,
    text: `From: ${params.name} <${params.email}>\nTopic: ${params.topic || '-'}\n\n${params.message}`,
    html:
      `<p><strong>Name:</strong> ${esc(params.name)}</p>` +
      `<p><strong>Email:</strong> ${esc(params.email)}</p>` +
      `<p><strong>Topic:</strong> ${esc(params.topic || '-')}</p><hr/>` +
      `<p>${esc(params.message).replace(/\n/g, '<br>')}</p>`,
  })
}
