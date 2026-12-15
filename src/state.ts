import { computed, signal } from '@preact/signals'
import type { ComponentChildren } from 'preact'
import * as db from './db/db'
import type { Item, Purchase, Settings } from './lib/types'
import { DEFAULT_CATEGORIES } from './lib/types'

export const purchases = signal<Purchase[]>([])
export const items = signal<Item[]>([])
export const settings = signal<Settings>({ categories: [...DEFAULT_CATEGORIES], lastBackup: null })
export const loaded = signal(false)

export const purchaseById = computed(() => new Map(purchases.value.map((p) => [p.id, p])))

export async function reload() {
  const [p, i, s] = await Promise.all([db.listPurchases(), db.listItems(), db.getSettings()])
  purchases.value = p.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
  items.value = i.sort((a, b) => b.createdAt - a.createdAt)
  settings.value = s
  loaded.value = true
}

/** Bittet den Browser, die Daten nicht automatisch zu löschen (wichtig, da sie nur auf dem Gerät liegen). */
export function requestPersistence() {
  navigator.storage?.persist?.().catch(() => {})
}

// ---------- Navigation ----------
export type Tab = 'overview' | 'inventory' | 'sales' | 'more'
export type Route =
  | { name: 'item'; id: string }
  | { name: 'purchase'; id: string }
  | { name: 'purchases' }
  | { name: 'categories' }
  | { name: 'capture'; mode: 'scan' | 'manual'; file?: File }
  | { name: 'edit-purchase'; id: string }

export const tab = signal<Tab>('overview')
export const stack = signal<Route[]>([])
export const inventoryFilter = signal<string>('alle')

export function push(r: Route) {
  stack.value = [...stack.value, r]
  window.scrollTo(0, 0)
}
export function pop() {
  stack.value = stack.value.slice(0, -1)
}
export function switchTab(t: Tab) {
  tab.value = t
  stack.value = []
  window.scrollTo(0, 0)
}

export const sheet = signal<ComponentChildren | null>(null)
export const viewer = signal<string | null>(null)
export const toast = signal<string | null>(null)
let toastTimer = 0
export function showToast(msg: string) {
  toast.value = msg
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => (toast.value = null), 2200)
}
