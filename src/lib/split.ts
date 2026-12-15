/** Verteilt einen Betrag gleichmäßig auf n Artikel; Rest-Cent gehen an die ersten. */
export function splitCost(totalCents: number, n: number): number[] {
  if (n <= 0) return []
  const base = Math.floor(totalCents / n)
  const rest = totalCents - base * n
  return Array.from({ length: n }, (_, i) => base + (i < rest ? 1 : 0))
}
