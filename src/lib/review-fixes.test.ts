import { describe, expect, it } from 'vitest'
import { inputToCents } from './money'
import { parseScreenshotText } from './parse'
import { monthlySummary } from './stats'
import { buildTaxCsv } from './export'
import { lineCosts } from '../screens/PurchaseForm'
import type { Item } from './types'

const order = (price: string, total: string, ship: string) =>
  `Einzelheiten des Auftrags\nShop >\nA\n${price} x1\nTotal ${total}\nLieferung ${ship}\nBestell-ID 577008420880751316`

describe('Review: Komma bei kostenlosem Versand', () => {
  it('markiert 714 € bei 0 € Versand zur Prüfung', () => {
    const [d] = parseScreenshotText(order('714 €', '714 €', '0,00 €'))
    expect(d.check).toContain('itemsCents')
    expect(d.check).toContain('totalCents')
  })
  it('Tausenderpunkt ist eindeutig', () => {
    const [d] = parseScreenshotText(order('1.299 €', '1.299 €', '0 €'))
    expect(d.itemsCents).toBe(129900)
    expect(d.check).toEqual([])
  })
})

describe('Review: Punkt als Dezimaltrennzeichen bei Eingaben', () => {
  it('liest 12.50 als 12,50 €', () => {
    expect(inputToCents('12.50')).toBe(1250)
    expect(inputToCents('1.5')).toBe(150)
  })
  it('liest 1.250 als Tausender', () => expect(inputToCents('1.250')).toBe(125000))
  it('lehnt drei Nachkommastellen ab', () => expect(inputToCents('12,555')).toBeNull())
})

describe('Review: Kopier-Symbol direkt an der Bestell-ID', () => {
  it('ignoriert angehängtes l', () => {
    const [d] = parseScreenshotText(order('35 €', '35 €', '0 €').replace('577008420880751316', '577008420880751316l'))
    expect(d.orderId).toBe('577008420880751316')
  })
})

describe('Review: ein Artikel trägt immer den Gesamtbetrag', () => {
  it('auch wenn ein alter manueller Anteil gespeichert ist', () => {
    expect(lineCosts([{ cost: '10,00', manual: true }], 4214)).toEqual([4214])
  })
})

describe('Review: Retoure zählt nicht als Einnahme', () => {
  const item: Item = {
    id: 'r', purchaseId: null, name: 'X', category: 'Sneaker', size: '', costCents: 1000, status: 'retoure',
    statusDate: '2026-03-01', imageIds: [], createdAt: 0, sale: { priceCents: 3000, costsCents: 0, date: '2026-03-01', platform: 'Vinted' },
  }
  it('nicht in der Statistik', () => expect(monthlySummary([], [item], 2026)[2].revenueCents).toBe(0))
  it('nicht im Steuer-Export', () => expect(buildTaxCsv([], [item], 2026)).not.toContain('Verkauf;'))
})
