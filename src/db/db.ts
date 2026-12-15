import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { DEFAULT_CATEGORIES, type Item, type Purchase, type Settings } from '../lib/types'

interface Schema extends DBSchema {
  purchases: { key: string; value: Purchase; indexes: { orderId: string } }
  items: { key: string; value: Item; indexes: { purchaseId: string } }
  images: { key: string; value: { id: string; blob: Blob } }
  settings: { key: string; value: Settings & { key: string } }
}

export interface BackupData {
  version: 1
  purchases: Purchase[]
  items: Item[]
  settings: Settings | null
  images: { id: string; blob: Blob }[]
}

let dbp: Promise<IDBPDatabase<Schema>> | null = null

export function openDb(): Promise<IDBPDatabase<Schema>> {
  dbp ??= openDB<Schema>('einkauf-verkauf', 1, {
    upgrade(d) {
      d.createObjectStore('purchases', { keyPath: 'id' }).createIndex('orderId', 'orderId')
      d.createObjectStore('items', { keyPath: 'id' }).createIndex('purchaseId', 'purchaseId')
      d.createObjectStore('images', { keyPath: 'id' })
      d.createObjectStore('settings', { keyPath: 'key' })
    },
  })
  return dbp
}

export async function savePurchaseWithItems(
  p: Purchase, items: Item[], images: { id: string; blob: Blob }[], deleteItemIds: string[] = [],
) {
  const d = await openDb()
  const removed = (await Promise.all(deleteItemIds.map((id) => d.get('items', id)))).filter((i): i is Item => !!i)
  const tx = d.transaction(['purchases', 'items', 'images'], 'readwrite')
  await Promise.all([
    ...removed.map((i) => tx.objectStore('items').delete(i.id)),
    ...removed.flatMap((i) => i.imageIds).map((id) => tx.objectStore('images').delete(id)),
    tx.objectStore('purchases').put(p),
    ...items.map((i) => tx.objectStore('items').put(i)),
    ...images.map((i) => tx.objectStore('images').put(i)),
    tx.done,
  ])
}

export async function listPurchases(): Promise<Purchase[]> {
  return (await openDb()).getAll('purchases')
}
export async function listItems(): Promise<Item[]> {
  return (await openDb()).getAll('items')
}
export async function getItem(id: string) {
  return (await openDb()).get('items', id)
}
export async function putItem(item: Item) {
  await (await openDb()).put('items', item)
}
export async function putImage(id: string, blob: Blob) {
  await (await openDb()).put('images', { id, blob })
}
export async function deleteItem(id: string) {
  const d = await openDb()
  const item = await d.get('items', id)
  const tx = d.transaction(['items', 'images'], 'readwrite')
  await Promise.all([
    tx.objectStore('items').delete(id),
    ...(item?.imageIds ?? []).map((i) => tx.objectStore('images').delete(i)),
    tx.done,
  ])
}
export async function deletePurchase(id: string) {
  const d = await openDb()
  const p = await d.get('purchases', id)
  const items = await d.getAllFromIndex('items', 'purchaseId', id)
  const imageIds = [...(p?.imageIds ?? []), ...items.flatMap((i) => i.imageIds)]
  const tx = d.transaction(['purchases', 'items', 'images'], 'readwrite')
  await Promise.all([
    tx.objectStore('purchases').delete(id),
    ...items.map((i) => tx.objectStore('items').delete(i.id)),
    ...imageIds.map((i) => tx.objectStore('images').delete(i)),
    tx.done,
  ])
}
export async function getImage(id: string): Promise<Blob | undefined> {
  return (await (await openDb()).get('images', id))?.blob
}
export async function findPurchaseByOrderId(orderId: string): Promise<Purchase | undefined> {
  if (!orderId) return undefined
  return (await openDb()).getFromIndex('purchases', 'orderId', orderId)
}
export async function getSettings(): Promise<Settings> {
  const s = await (await openDb()).get('settings', 'main')
  return { categories: s?.categories ?? [...DEFAULT_CATEGORIES], lastBackup: s?.lastBackup ?? null }
}
export async function putSettings(s: Settings) {
  await (await openDb()).put('settings', { ...s, key: 'main' })
}
export async function exportAll(): Promise<BackupData> {
  const d = await openDb()
  const [purchases, items, images, s] = await Promise.all([
    d.getAll('purchases'), d.getAll('items'), d.getAll('images'), d.get('settings', 'main'),
  ])
  return { version: 1, purchases, items, images, settings: s ? { categories: s.categories, lastBackup: s.lastBackup } : null }
}
export async function replaceAll(data: BackupData) {
  const d = await openDb()
  const tx = d.transaction(['purchases', 'items', 'images', 'settings'], 'readwrite')
  const ops: Promise<unknown>[] = [
    tx.objectStore('purchases').clear(), tx.objectStore('items').clear(),
    tx.objectStore('images').clear(), tx.objectStore('settings').clear(),
  ]
  for (const p of data.purchases) ops.push(tx.objectStore('purchases').put(p))
  for (const i of data.items) ops.push(tx.objectStore('items').put(i))
  for (const i of data.images) ops.push(tx.objectStore('images').put(i))
  if (data.settings) ops.push(tx.objectStore('settings').put({ ...data.settings, key: 'main' }))
  ops.push(tx.done)
  await Promise.all(ops)
}
