/** Liest einen deutschen Euro-Betrag ("1.234,50 €", "35 €") und gibt Cent zurück. */
export function parseEuro(text: string): number | null {
  const m = text.match(/-?\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|-?\d+(?:,\d{1,2})?/)
  if (!m) return null
  const [whole, frac = ''] = m[0].replace(/\./g, '').split(',')
  const sign = whole.startsWith('-') ? -1 : 1
  const euros = Math.abs(parseInt(whole, 10))
  const cents = frac ? parseInt(frac.padEnd(2, '0'), 10) : 0
  return sign * (euros * 100 + cents)
}

const fmt = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export function formatEuro(cents: number): string {
  const s = fmt.format(Math.abs(cents) / 100)
  return (cents < 0 ? '−' : '') + s + ' €'
}

/** Wandelt eine Benutzereingabe ("12,5") in Cent um; leer → null. */
export function inputToCents(v: string): number | null {
  const s = v.replace(/[\s€]/g, '')
  if (!s) return null
  if (s.includes(',')) return /,\d{3,}$/.test(s) ? null : parseEuro(s)
  // Englische Tastatur: „12.50“ ist ein Dezimalpunkt, „1.250“ ein Tausenderpunkt.
  if (/^\d+\.\d{1,2}$/.test(s)) return parseEuro(s.replace('.', ','))
  return parseEuro(s)
}

export function centsToInput(c: number | null | undefined): string {
  if (c == null) return ''
  return (c / 100).toFixed(2).replace('.', ',')
}
