import { expect, it } from 'vitest'
import { lineCosts } from './PurchaseForm'

it('verteilt Rest nach manuellen Anteilen gleichmäßig', () => {
  expect(lineCosts([{ cost: '10,00', manual: true }, { cost: '', manual: false }, { cost: '', manual: false }], 4001)).toEqual([1000, 1501, 1500])
})
it('ohne manuelle Anteile gleichmäßig', () => {
  expect(lineCosts([{ cost: '', manual: false }, { cost: '', manual: false }], 4214)).toEqual([2107, 2107])
})
