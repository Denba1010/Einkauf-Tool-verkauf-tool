import { parseEuro } from './money'

export type CheckField = 'itemsCents' | 'shippingCents' | 'totalCents'

export interface Draft {
  seller: string
  name: string
  size: string
  itemsCents: number | null
  shippingCents: number | null
  totalCents: number | null
  orderId: string
  date: string | null
  /** Felder, die die Erkennung nicht sicher lesen konnte. */
  check: CheckField[]
}

/** Ein gelesener Betrag plus mögliche Deutungen, falls das Komma verschluckt wurde. */
interface Amount {
  options: number[]
  ambiguous: boolean
}

const EURO_RE = /(\d[\d.,]*)\s*[€E]/

function readAmount(s: string | undefined): Amount | null {
  if (!s) return null
  const m = s.match(EURO_RE) ?? s.match(/(\d[\d.,]*)/)
  if (!m) return null
  const raw = m[1].replace(/[.,]$/, '')
  const cents = parseEuro(raw)
  if (cents == null) return null
  const digits = raw.replace(/\D/g, '')
  // Komma oder Tausenderpunkt („1.299 €“) machen den Betrag eindeutig.
  if (raw.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(raw) || digits.length < 3) return { options: [cents], ambiguous: false }
  const asCents = parseInt(digits, 10)
  // Ab 4 Ziffern ohne Komma ist ein verschlucktes Komma wahrscheinlicher als ein Preis über 1.000 €.
  return { options: digits.length >= 4 ? [asCents, cents] : [cents, asCents], ambiguous: true }
}

export function normalizeOrderId(s: string): string {
  return s.replace(/[Oo]/g, '0').replace(/[lI|]/g, '1').replace(/\D/g, '')
}

function findOrderId(line: string): string {
  // Nur Teile mit echter Ziffer zählen – sonst wird z. B. das Kopier-Symbol („|“, „l“) zur 1.
  const rest = line.replace(/^.*?(Bestell-ID|Bestellnummer)/i, '')
  const tokens = rest.split(/\s+/).filter((t) => /\d/.test(t))
  if (tokens.length) tokens[tokens.length - 1] = tokens[tokens.length - 1].replace(/[lI|]+\W*$/, '')
  const id = tokens.map(normalizeOrderId).join('')
  return id.length >= 15 && id.length <= 20 ? id : ''
}

const isNoiseToken = (t: string) => /^[^A-Za-z0-9ÄÖÜäöü]+$/.test(t) || (/^[A-ZÄÖÜ]{1,4}$/.test(t))

/** Entfernt OCR-Rauschen (Bildreste, Symbole) am Zeilenanfang. */
function stripLeadingNoise(line: string): string {
  const t = line.trim().split(/\s+/)
  while (t.length > 1 && isNoiseToken(t[0]) && t.slice(1).join(' ').length > 3) t.shift()
  return t.join(' ')
}

function cleanName(line: string): string {
  return stripLeadingNoise(line).replace(/\s*(\.{2,}|…)\s*$/, '').trim()
}

function chatSeller(lines: string[]): string {
  const head = lines.find((l) => /^\s*</.test(l) && !/Einzelheiten des Auftrags/i.test(l))
  if (!head) return ''
  let s = head.replace(/^\s*<\s*/, '')
  if (s.includes('(')) s = s.slice(0, s.indexOf('('))
  return s.replace(/\bLIVE\b/g, '').trim()
}

/** Wählt die Deutung, bei der Artikel + Versand = Gesamt aufgeht. */
function reconcile(items: Amount | null, ship: Amount | null, total: Amount | null) {
  const check: CheckField[] = []
  const pick = (a: Amount | null) => a?.options[0] ?? null
  if (items && ship && total) {
    const hits: [number, number, number][] = []
    for (const i of items.options) for (const s of ship.options) for (const t of total.options) if (i + s === t) hits.push([i, s, t])
    if (hits.length > 0) {
      // Mehrere passende Deutungen (z. B. bei 0 € Versand): die abweichenden Felder zur Prüfung markieren.
      const fields: CheckField[] = ['itemsCents', 'shippingCents', 'totalCents']
      fields.forEach((f, k) => new Set(hits.map((h) => h[k])).size > 1 && check.push(f))
      const [i, s, t] = hits[0]
      return { itemsCents: i, shippingCents: s, totalCents: t, check }
    }
  }
  let itemsCents = pick(items)
  let shippingCents = pick(ship)
  let totalCents = pick(total)
  if (items?.ambiguous) check.push('itemsCents')
  if (ship?.ambiguous) check.push('shippingCents')
  if (total?.ambiguous) check.push('totalCents')
  if (totalCents == null && itemsCents != null) totalCents = itemsCents + (shippingCents ?? 0)
  if (shippingCents == null && itemsCents != null && totalCents != null && totalCents >= itemsCents) {
    shippingCents = totalCents - itemsCents
  }
  if (items && ship && total && check.length === 0) check.push('totalCents')
  return { itemsCents, shippingCents, totalCents, check }
}

function parseOrderView(lines: string[]): Draft[] {
  const start = lines.findIndex((l) => /Einzelheiten des Auftrags/i.test(l))
  let sellerIdx = -1
  for (let i = start + 1; i < lines.length; i++) {
    if (/[>›]\s*$/.test(lines[i]) && !/Videobeleg|Schutz|Einzelheiten|verwende/i.test(lines[i])) {
      sellerIdx = i
      break
    }
  }
  const seller = sellerIdx >= 0 ? stripLeadingNoise(lines[sellerIdx].replace(/\s*[>›]\s*$/, '').replace(/^[^A-Za-z0-9]+/, '')) : ''
  const name = sellerIdx >= 0 ? (lines[sellerIdx + 1] ?? '').trim() : ''
  const sizeLine = sellerIdx >= 0 ? (lines[sellerIdx + 2] ?? '') : ''
  const sizeTok = sizeLine.trim().split(/\s+/).pop() ?? ''
  const size = sizeTok.length <= 6 && !EURO_RE.test(sizeLine) ? sizeTok : ''

  const priceLine = lines.find((l) => /€\s*[xX]\s*\d/.test(l))
  const value = (label: RegExp) => lines.find((l) => label.test(l))?.replace(label, '')
  const amounts = reconcile(
    readAmount(priceLine),
    readAmount(value(/^.*?Lieferung/i)),
    readAmount(value(/^.*?Total/i)),
  )
  const idLine = lines.find((l) => /Bestell-ID/i.test(l))
  return [{ seller, name, size, orderId: idLine ? findOrderId(idLine) : '', date: null, ...amounts }]
}

function parseChat(lines: string[]): Draft[] {
  const seller = chatSeller(lines)
  const drafts: Draft[] = []
  lines.forEach((line, i) => {
    const m = line.match(/\d+\s*Artikel\s*[-·•.]+\s*(.*)$/)
    if (!m) return
    let n = i - 1
    while (n >= 0 && cleanName(lines[n]).length <= 4) n--
    const amount = readAmount(m[1])
    const idLine = lines.slice(i + 1, i + 4).find((l) => /Bestellnummer/i.test(l))
    const check: CheckField[] = amount?.ambiguous ? ['itemsCents', 'totalCents'] : []
    const cents = amount?.options[0] ?? null
    drafts.push({
      seller, name: n >= 0 ? cleanName(lines[n]) : '', size: '',
      itemsCents: cents, shippingCents: 0, totalCents: cents,
      orderId: idLine ? findOrderId(idLine) : '', date: null, check,
    })
  })
  return drafts
}

export function parseScreenshotText(text: string): Draft[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  if (lines.some((l) => /Bestell-ID|Einzelheiten des Auftrags/i.test(l))) return parseOrderView(lines)
  if (lines.some((l) => /\d+\s*Artikel\s*[-·•.]/.test(l))) return parseChat(lines)
  return []
}
