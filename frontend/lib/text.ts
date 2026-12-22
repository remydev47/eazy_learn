// Plain text from Moodle strings. Moodle's web services return names through
// format_string(), which escapes them ("Q&A" arrives as "Q&amp;A"), and summaries as
// HTML ("&nbsp;", tags). React escapes text again, so without decoding a visitor would
// see "Q&amp;A". Safe for server and client code.

const NAMED: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  ndash: '–', mdash: '—', hellip: '…', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”',
  copy: '©', reg: '®', trade: '™',
}

/** Decode HTML entities: named ones above, and numeric ones ("&#39;", "&#x2019;"). */
export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, e: string) => {
    if (e[0] === '#') {
      const cp = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : match
    }
    return NAMED[e] ?? NAMED[e.toLowerCase()] ?? match
  })
}

/**
 * Moodle HTML or a formatted name as plain text: tags removed (block ends and line
 * breaks become spaces), entities decoded, white space collapsed. Tags go before
 * entities are decoded, so an escaped "&lt;b&gt;" stays visible as the text "<b>".
 */
export function htmlToText(html: string | null | undefined): string {
  if (!html) return ''
  const noTags = html.replace(/<br\s*\/?>|<\/(p|div|li|h[1-6])>/gi, ' ').replace(/<[^>]*>/g, '')
  return decodeEntities(noTags).replace(/\s+/g, ' ').trim()
}
