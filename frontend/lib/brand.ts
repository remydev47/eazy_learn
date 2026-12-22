/**
 * Brand and locale settings: the one place to change the name, contact address,
 * currency, locale, time zone and colour. Safe for both server and client code.
 *
 * - Colour: the root layout puts `colors.primary` in the `--brand` CSS variable,
 *   which Tailwind exposes as `brand` (`bg-brand`, `text-brand`, `ring-brand/20`;
 *   see app/globals.css). Charts and emails read it from here.
 * - Currency: must be one the Paystack account accepts. Paystack amounts are in the
 *   currency's smallest unit (×100 for KES, NGN, GHS, ZAR and USD).
 * - Formatting always passes the locale and time zone explicitly. Leaving them out
 *   uses the machine's defaults: the server (UTC on Vercel) and the visitor's browser
 *   would then disagree, showing the wrong times and breaking hydration.
 *
 * Marketing copy and sample content (events, demos) also mention the brand and are
 * written per brand; rewrite them for a new one.
 */
export const BRAND = {
  name: 'KodeClass',
  /** The wordmark's two halves: the second is drawn in the brand colour. */
  wordmark: ['Kode', 'Class'],
  domain: 'kodeclass.com',
  supportEmail: 'support@kodeclass.com',
  locale: 'en-KE',
  timeZone: 'Africa/Nairobi',
  currency: 'KES',
  colors: {
    primary: '#1A6EF5',
  },
  /** Profile links for the footer. Only the ones set are shown. */
  social: {
    x: '' as string,
    linkedin: '' as string,
    youtube: '' as string,
  },
} as const

const moneyFmt = new Intl.NumberFormat(BRAND.locale, {
  style: 'currency',
  currency: BRAND.currency,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  trailingZeroDisplay: 'stripIfInteger', // "Ksh 4,000", but "Ksh 1,499.50"
})
const compactMoneyFmt = new Intl.NumberFormat(BRAND.locale, {
  style: 'currency',
  currency: BRAND.currency,
  notation: 'compact',
  maximumFractionDigits: 2,
})
const numberFmt = new Intl.NumberFormat(BRAND.locale)

/** An amount in the major unit (shillings, not cents): "Ksh 4,000". */
export function formatMoney(amount: number, opts: { compact?: boolean } = {}): string {
  return (opts.compact ? compactMoneyFmt : moneyFmt).format(amount)
}

/** A count with the locale's digit grouping: "12,480". */
export function formatNumber(n: number): string {
  return numberFmt.format(n)
}

type DateInput = Date | number | string

/** A date or time in the brand's locale and time zone. Pass the parts you want shown. */
export function formatDate(value: DateInput, opts: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(BRAND.locale, { timeZone: BRAND.timeZone, ...opts }).format(new Date(value))
}

/** Day number in the brand's time zone, for comparing calendar days. */
function dayNumber(value: DateInput): number {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BRAND.timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(value))
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value)
  return Date.UTC(get('year'), get('month') - 1, get('day')) / 86_400_000
}

/** Calendar days from `from` to `to` in the brand's time zone: 0 = same day, 1 = the next day. */
export function calendarDaysBetween(from: DateInput, to: DateInput): number {
  return dayNumber(to) - dayNumber(from)
}
