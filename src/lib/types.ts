export type Status = 'bestellt' | 'angekommen' | 'online' | 'verkauft' | 'retoure'

export const STATUSES: Status[] = ['bestellt', 'angekommen', 'online', 'verkauft', 'retoure']
export const STATUS_LABEL: Record<Status, string> = {
  bestellt: 'Bestellt', angekommen: 'Angekommen', online: 'Online', verkauft: 'Verkauft', retoure: 'Retoure',
}
export const DEFAULT_CATEGORIES = ['Hoodies', 'Sweater', 'Sneaker', 'Hosen', 'T-Shirts', 'Sonstiges']

export interface Purchase {
  id: string
  date: string // YYYY-MM-DD
  seller: string
  platform: string
  orderId: string
  itemsCents: number
  shippingCents: number
  totalCents: number
  imageIds: string[]
  note: string
  createdAt: number
}

export interface Sale {
  priceCents: number
  date: string
  platform: string
  costsCents: number
}

export interface Item {
  id: string
  purchaseId: string | null
  name: string
  category: string
  size: string
  costCents: number
  status: Status
  statusDate: string
  sale: Sale | null
  imageIds: string[]
  createdAt: number
}

export interface Settings {
  categories: string[]
  lastBackup: number | null
}

export function itemProfit(item: Item): number | null {
  if (!item.sale) return null
  return item.sale.priceCents - item.sale.costsCents - item.costCents
}

export function newId(): string {
  return crypto.randomUUID()
}

export function today(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
