import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { normalizeOrderId, parseScreenshotText } from './parse'

const fx = (n: string) => readFileSync(new URL(`./fixtures/${n}.txt`, import.meta.url), 'utf8')

describe('Auftragsansicht', () => {
  it('liest Händler, Artikel, Größe, Preise und Bestell-ID', () => {
    const [d, ...rest] = parseScreenshotText(fx('auftrag'))
    expect(rest).toEqual([])
    expect(d.seller).toBe('PremiumSneakerClub')
    expect(d.name).toBe('item as shown')
    expect(d.size).toBe('40')
    expect(d.orderId).toBe('577008420880751316')
  })
  it('repariert verschluckte Kommas über Artikel + Versand = Total', () => {
    const [d] = parseScreenshotText(fx('auftrag'))
    expect(d.itemsCents).toBe(3500)
    expect(d.shippingCents).toBe(714)
    expect(d.totalCents).toBe(4214)
    expect(d.check).toEqual([])
  })
  it('Versand 0 €', () => {
    const [d] = parseScreenshotText(fx('auftrag-ohne-versand'))
    expect(d).toMatchObject({ itemsCents: 4700, shippingCents: 0, totalCents: 4700, size: '41', orderId: '577008420609235668' })
  })
})

describe('Chat-Bestellbestätigung', () => {
  it('erkennt mehrere Bestellungen auf einem Screenshot', () => {
    const ds = parseScreenshotText(fx('chat-zwei'))
    expect(ds.map((d) => [d.name, d.totalCents, d.orderId])).toEqual([
      ['FAVELA-SWEATER 09.12', 2682, '577008367238355668'],
      ['FAVELA-SWEATER 09.12', 2300, '577008368640563924'],
    ])
    expect(ds[0].seller).toBe('Bibo Deals GmbH')
  })
  it('entfernt OCR-Rauschen vor dem Namen und Auslassungspunkte', () => {
    const [d] = parseScreenshotText(fx('chat-exalted'))
    expect(d.name).toBe('EXALTED - SWEATER 11')
    expect(d.totalCents).toBe(2182)
    expect(d.itemsCents).toBe(2182)
    expect(d.seller).toBe('Bibo Deals GmbH')
  })
  it('markiert Beträge ohne Komma ab 100 € zur Prüfung', () => {
    const [d] = parseScreenshotText('< Shop (1)\nBestellbestätigung\nHOODIE\n1 Artikel - 2682 €\nBestellnummer 577008367238355668')
    expect(d.check).toContain('totalCents')
  })
})

describe('normalizeOrderId', () => {
  it('korrigiert O/o/l/I und Leerzeichen', () => {
    expect(normalizeOrderId('5770O84 2O88O751316')).toBe('577008420880751316')
    expect(normalizeOrderId('57700842O6O9235668 —*')).toBe('577008420609235668')
  })
})

it('liefert leere Liste bei unbekanntem Text', () => {
  expect(parseScreenshotText('nur rauschen')).toEqual([])
})

describe('Kopier-Symbol neben der Bestell-ID', () => {
  it('wird nicht als Ziffer gelesen', () => {
    const [d] = parseScreenshotText('Einzelheiten des Auftrags\nShop >\nA\n35 € x1\nTotal 35 €\nBestell-ID 577008420880751316 |')
    expect(d.orderId).toBe('577008420880751316')
    const [e] = parseScreenshotText('Einzelheiten des Auftrags\nShop >\nA\n35 € x1\nTotal 35 €\nBestell-ID 577008420880751316 (l')
    expect(e.orderId).toBe('577008420880751316')
  })
})
