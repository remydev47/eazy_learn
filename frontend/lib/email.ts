import 'server-only'
import nodemailer from 'nodemailer'
import { BRAND, formatDate, formatMoney } from './brand'

const GMAIL_USER = process.env.GMAIL_USER
const GMAIL_APP_PASSWORD = process.env.GMAIL_APP_PASSWORD

function transporter() {
  if (!GMAIL_USER || !GMAIL_APP_PASSWORD) {
    throw new Error('GMAIL_USER / GMAIL_APP_PASSWORD not configured')
  }
  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD },
    // nodemailer waits up to 2 min to connect and 10 min on a stalled socket by
    // default; give up much sooner so a Gmail hiccup can't hang the request.
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  })
}

const FROM = `${BRAND.name} <${GMAIL_USER}>`
const C = BRAND.colors.primary // inline styles: email clients ignore stylesheets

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
      <h2 style="color:${C}">Welcome to ${BRAND.name}, ${firstName}!</h2>
      <p>Confirm your email to activate your account and start learning.</p>
      <p style="margin:28px 0">
        <a href="${verifyUrl}" style="background:${C};color:#fff;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600;display:inline-block">
          Verify my email
        </a>
      </p>
      <p style="color:#64748b;font-size:13px">Or paste this link into your browser:<br>${verifyUrl}</p>
      <p style="color:#94a3b8;font-size:12px;margin-top:24px">This link expires in 24 hours. If you didn't sign up, ignore this email.</p>
    </div>`
  await transporter().sendMail({
    from: FROM,
    to,
    subject: `Verify your ${BRAND.name} email`,
    text: `Welcome to ${BRAND.name}, ${oneLine(rawFirstName)}! Verify your email: ${rawVerifyUrl}`,
    html,
  })
}

export async function sendPasswordResetEmail(to: string, rawFirstName: string, rawResetUrl: string) {
  const firstName = esc(rawFirstName)
  const resetUrl = esc(rawResetUrl)
  const html = `
    <div style="font-family:system-ui,Arial,sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
      <h2 style="color:${C}">Reset your ${BRAND.name} password</h2>
      <p>Hi ${firstName}, we received a request to reset your password. Click below to choose a new one.</p>
      <p style="margin:28px 0">
        <a href="${resetUrl}" style="background:${C};color:#fff;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600;display:inline-block">
          Reset my password
        </a>
      </p>
      <p style="color:#64748b;font-size:13px">Or paste this link into your browser:<br>${resetUrl}</p>
      <p style="color:#94a3b8;font-size:12px;margin-top:24px">This link expires in 1 hour. If you didn't request this, you can safely ignore this email — your password won't change.</p>
    </div>`
  await transporter().sendMail({
    from: FROM,
    to,
    subject: `Reset your ${BRAND.name} password`,
    text: `Reset your ${BRAND.name} password: ${rawResetUrl} (expires in 1 hour). If you didn't request this, ignore this email.`,
    html,
  })
}

/** Deliver a contact-form submission to the site inbox. */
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
    subject: `[${BRAND.name} Contact] ${oneLine(params.topic || 'Enquiry', 60)} — ${oneLine(params.name, 60)}`,
    text: `From: ${params.name} <${params.email}>\nTopic: ${params.topic || '-'}\n\n${params.message}`,
    html:
      `<p><strong>Name:</strong> ${esc(params.name)}</p>` +
      `<p><strong>Email:</strong> ${esc(params.email)}</p>` +
      `<p><strong>Topic:</strong> ${esc(params.topic || '-')}</p><hr/>` +
      `<p>${esc(params.message).replace(/\n/g, '<br>')}</p>`,
  })
}

export interface PaymentReceipt {
  to: string
  reference: string
  amountKes: number
  /** What was bought: a course title, or a tier name like "Beginner Track". */
  item: string
  /** Titles of the courses this payment just unlocked. */
  courses: string[]
  /** Tier only: courses still being added (a retry finishes them). */
  pending?: number
  paidAt: string // ISO time from Paystack
  /** Absolute link to the learner's dashboard, when the site origin is known. */
  dashboardUrl?: string
}

/** Receipt and enrolment confirmation after a successful payment. */
export async function sendPaymentReceipt(r: PaymentReceipt) {
  const amount = formatMoney(r.amountKes)
  const paid = new Date(r.paidAt)
  const date = Number.isNaN(paid.getTime()) ? '' : formatDate(paid, { dateStyle: 'medium', timeStyle: 'short' })
  const pendingLine = r.pending
    ? `${r.pending} more course${r.pending === 1 ? ' is' : 's are'} being added and will appear on your dashboard shortly.`
    : ''
  const row = (label: string, value: string) =>
    `<tr><td style="padding:6px 0;color:#64748b">${label}</td><td style="padding:6px 0;text-align:right;font-weight:600">${value}</td></tr>`
  const html = `
    <div style="font-family:system-ui,Arial,sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
      <h2 style="color:${C}">Payment received. You're enrolled!</h2>
      <p>Thanks for learning with ${esc(BRAND.name)}. Keep this email as your receipt.</p>
      <table style="width:100%;border-collapse:collapse;margin:20px 0;border-top:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0">
        ${row('Item', esc(r.item))}
        ${row('Amount paid', esc(amount))}
        ${date ? row('Date', esc(date)) : ''}
        ${row('Reference', `<span style="font-family:monospace">${esc(r.reference)}</span>`)}
      </table>
      <p style="margin-bottom:6px">You now have access to:</p>
      <ul style="margin-top:0">${r.courses.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
      ${pendingLine ? `<p style="color:#64748b">${esc(pendingLine)}</p>` : ''}
      ${r.dashboardUrl ? `
      <p style="margin:28px 0">
        <a href="${esc(r.dashboardUrl)}" style="background:${C};color:#fff;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600;display:inline-block">
          Start learning
        </a>
      </p>` : ''}
      <p style="color:#94a3b8;font-size:12px;margin-top:24px">Questions about this payment? Reply to this email and quote the reference above.</p>
    </div>`
  const text = [
    "Payment received. You're enrolled!",
    `Item: ${oneLine(r.item)}`,
    `Amount paid: ${amount}`,
    date ? `Date: ${date}` : null,
    `Reference: ${oneLine(r.reference)}`,
    '',
    'You now have access to:',
    ...r.courses.map((c) => `- ${oneLine(c)}`),
    pendingLine || null,
    r.dashboardUrl ? `Start learning: ${r.dashboardUrl}` : null,
  ].filter((l) => l !== null).join('\n')
  await transporter().sendMail({
    from: FROM,
    to: r.to,
    // "Reply to this email" should reach a person, not the sending account.
    replyTo: process.env.CONTACT_EMAIL || undefined,
    subject: `Your ${BRAND.name} receipt: ${oneLine(r.item, 80)}`,
    text,
    html,
  })
}
