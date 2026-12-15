import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import * as db from './db'
import type { Item, Purchase } from '../lib/types'

const purchase: Purchase = {
  id: 'p1', date: '2026-12-10', seller: 'Shop', platform: 'TikTok Shop', orderId: '577008420880751316',
  itemsCents: 3500, shippingCents: 714, totalCents: 4214, imageIds: ['img1'], note: '', createdAt: 1,
}
const mkItem = (id: string): Item => ({
  id, purchaseId: 'p1', name: 'Sneaker', category: 'Sneaker', size: '40', costCents: 2107,
  status: 'bestellt', statusDate: '2026-12-10', sale: null, imageIds: [], createdAt: 1,
})

beforeEach(async () => {
  await db.replaceAll({ version: 1, purchases: [], items: [], settings: null, images: [] })
})

describe('db', () => {
  it('speichert Einkauf mit Artikeln und Bild', async () => {
    await db.savePurchaseWithItems(purchase, [mkItem('i1'), mkItem('i2')], [{ id: 'img1', blob: new Blob(['x']) }])
    expect((await db.listItems()).length).toBe(2)
    expect((await db.listPurchases()).length).toBe(1)
    expect(await db.getImage('img1')).toBeDefined()
  })
  it('findet Einkauf per Bestell-ID', async () => {
    await db.savePurchaseWithItems(purchase, [], [])
    expect((await db.findPurchaseByOrderId('577008420880751316'))?.id).toBe('p1')
    expect(await db.findPurchaseByOrderId('123')).toBeUndefined()
  })
  it('löscht Einkauf mitsamt Artikeln und Bildern', async () => {
    await db.savePurchaseWithItems(purchase, [mkItem('i1')], [{ id: 'img1', blob: new Blob(['x']) }])
    await db.deletePurchase('p1')
    expect(await db.listItems()).toEqual([])
    expect(await db.getImage('img1')).toBeUndefined()
  })
  it('liefert Standard-Einstellungen', async () => {
    const s = await db.getSettings()
    expect(s.categories).toContain('Hoodies')
    expect(s.lastBackup).toBeNull()
  })
})

describe('Review: Bearbeiten löscht entfernte Artikel im selben Schritt', () => {
  it('entfernt Artikel samt Fotos beim Speichern', async () => {
    const withPhoto = { ...mkItem('i2'), imageIds: ['ph'] }
    await db.savePurchaseWithItems(purchase, [mkItem('i1'), withPhoto], [{ id: 'ph', blob: new Blob(['x']) }])
    await db.savePurchaseWithItems(purchase, [mkItem('i1')], [], ['i2'])
    expect((await db.listItems()).map((i) => i.id)).toEqual(['i1'])
    expect(await db.getImage('ph')).toBeUndefined()
  })
})
