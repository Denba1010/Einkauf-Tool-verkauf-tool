import { describe, expect, it } from 'vitest'
import { inventoryValue, monthlySummary, statusCounts } from './stats'
import type { Item, Purchase } from './types'

const p: Purchase = {
  id: 'p', date: '2026-01-15', seller: 'S', platform: 'TikTok Shop', orderId: '1', itemsCents: 3500,
  shippingCents: 714, totalCents: 4214, imageIds: [], note: '', createdAt: 0,
}
const base: Item = {
  id: 'a', purchaseId: 'p', name: 'A', category: 'Sneaker', size: '', costCents: 500, status: 'online',
  statusDate: '2026-01-15', sale: null, imageIds: [], createdAt: 0,
}
const sold: Item = { ...base, id: 'b', status: 'verkauft', sale: { priceCents: 6000, costsCents: 500, date: '2026-03-02', platform: 'Vinted' } }

describe('monthlySummary', () => {
  const m = monthlySummary([p], [base, sold], 2026)
  it('hat 12 Monate', () => expect(m.length).toBe(12))
  it('Ausgaben nach Einkaufsdatum', () => expect(m[0].spentCents).toBe(4214))
  it('Einnahmen und Gewinn nach Verkaufsdatum', () => {
    expect(m[2].revenueCents).toBe(5500)
    expect(m[2].profitCents).toBe(5000)
  })
  it('ignoriert andere Jahre', () => {
    expect(monthlySummary([p], [sold], 2025).every((x) => x.spentCents === 0 && x.revenueCents === 0)).toBe(true)
  })
})

describe('Bestand', () => {
  it('Bestandswert ohne verkaufte und Retouren', () => {
    expect(inventoryValue([base, sold, { ...base, id: 'c', status: 'retoure' }])).toBe(500)
  })
  it('zählt Status', () => {
    expect(statusCounts([base, sold])).toEqual({ bestellt: 0, angekommen: 0, online: 1, verkauft: 1, retoure: 0 })
  })
})
