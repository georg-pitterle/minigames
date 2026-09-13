const TAG = /<([a-zA-Z][\w-]*)((?:\s[^>]*)?)>/g
const STYLE_ATTRIBUTE = /(?:^|\s)style\s*=/i
const HANDLER_ATTRIBUTE = /(?:^|\s)on[a-z]+\s*=/i
const SRC_ATTRIBUTE = /(?:^|\s)src\s*=/i

/**
 * Findet Inline-CSS und Inline-JS in einer HTML-Seite. Der Server liefert mit einer strikten
 * Content-Security-Policy aus; jede Fundstelle würde dort blockiert. Geprüft werden nur
 * Tags und ihre Attribute, nicht der sichtbare Text.
 */
export function findInlineCode(html: string): string[] {
  const findings: string[] = []

  for (const [, name = '', attributes = ''] of html.matchAll(TAG)) {
    const tag = name.toLowerCase()
    if (tag === 'style') findings.push('<style>-Block')
    if (tag === 'script' && !SRC_ATTRIBUTE.test(attributes)) findings.push('<script> ohne src')
    if (STYLE_ATTRIBUTE.test(attributes)) findings.push('style-Attribut')
    if (HANDLER_ATTRIBUTE.test(attributes)) findings.push('Event-Handler-Attribut')
  }

  return findings
}
