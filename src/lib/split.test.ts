import { describe, expect, it } from 'vitest'
import { splitCost } from './split'
import { itemProfit, type Item } from './types'

describe('splitCost', () => {
  it('verteilt Rest-Cent auf die ersten Artikel', () => {
    expect(splitCost(1000, 3)).toEqual([334, 333, 333])
  })
  it('einzelner Artikel bekommt alles', () => {
    expect(splitCost(4214, 1)).toEqual([4214])
  })
  it('Summe bleibt exakt gleich', () => {
    expect(splitCost(999, 4).reduce((a, b) => a + b)).toBe(999)
  })
  it('0 Artikel ergibt leere Liste', () => {
    expect(splitCost(500, 0)).toEqual([])
  })
})

describe('itemProfit', () => {
  const item: Item = {
    id: 'a', purchaseId: null, name: 'Hoodie', category: 'Hoodies', size: 'M', costCents: 2300,
    status: 'verkauft', statusDate: '2026-12-01', sale: null, imageIds: [], createdAt: 0,
  }
  it('rechnet Verkauf minus Kosten minus Einkauf', () => {
    expect(itemProfit({ ...item, sale: { priceCents: 4000, costsCents: 0, date: '2026-12-01', platform: 'Vinted' } })).toBe(1700)
  })
  it('null ohne Verkauf', () => {
    expect(itemProfit(item)).toBeNull()
  })
})
