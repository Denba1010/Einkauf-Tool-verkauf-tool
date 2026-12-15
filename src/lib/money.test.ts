import { describe, expect, it } from 'vitest'
import { formatEuro, parseEuro } from './money'

describe('parseEuro', () => {
  it('liest deutsche Beträge in Cent', () => {
    expect(parseEuro('26,82 €')).toBe(2682)
    expect(parseEuro('35 €')).toBe(3500)
    expect(parseEuro('1.234,50 €')).toBe(123450)
    expect(parseEuro('7,14€')).toBe(714)
    expect(parseEuro('0 €')).toBe(0)
  })
  it('akzeptiert OCR-Fehler E statt €', () => {
    expect(parseEuro('42,14 E')).toBe(4214)
  })
  it('liefert null ohne Zahl', () => {
    expect(parseEuro('abc')).toBeNull()
    expect(parseEuro('')).toBeNull()
  })
})

describe('formatEuro', () => {
  it('formatiert deutsch mit Tausenderpunkt', () => {
    expect(formatEuro(123456)).toBe('1.234,56 €')
    expect(formatEuro(0)).toBe('0,00 €')
  })
  it('nutzt echtes Minuszeichen', () => {
    expect(formatEuro(-500)).toBe('−5,00 €')
  })
})

describe('Eingabefelder', () => {
  it('wandelt Eingaben in Cent und zurück', async () => {
    const { inputToCents, centsToInput } = await import('./money')
    expect(inputToCents('12,5')).toBe(1250)
    expect(inputToCents('  ')).toBeNull()
    expect(centsToInput(1250)).toBe('12,50')
    expect(centsToInput(null)).toBe('')
  })
})
