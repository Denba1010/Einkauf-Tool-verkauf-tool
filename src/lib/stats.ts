import { STATUSES, type Item, type Purchase, type Status } from './types'

export interface MonthSummary {
  month: number // 0–11
  spentCents: number
  revenueCents: number
  profitCents: number
}

const yearOf = (d: string) => Number(d.slice(0, 4))
const monthOf = (d: string) => Number(d.slice(5, 7)) - 1

export function monthlySummary(purchases: Purchase[], items: Item[], year: number): MonthSummary[] {
  const m: MonthSummary[] = Array.from({ length: 12 }, (_, month) => ({ month, spentCents: 0, revenueCents: 0, profitCents: 0 }))
  for (const p of purchases) if (yearOf(p.date) === year) m[monthOf(p.date)].spentCents += p.totalCents
  for (const i of items) {
    if (!i.sale || i.status === 'retoure' || yearOf(i.sale.date) !== year) continue
    const net = i.sale.priceCents - i.sale.costsCents
    const row = m[monthOf(i.sale.date)]
    row.revenueCents += net
    row.profitCents += net - i.costCents
  }
  return m
}

export function inventoryValue(items: Item[]): number {
  return items.filter((i) => i.status !== 'verkauft' && i.status !== 'retoure').reduce((s, i) => s + i.costCents, 0)
}

export function statusCounts(items: Item[]): Record<Status, number> {
  const c = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<Status, number>
  for (const i of items) c[i.status]++
  return c
}
