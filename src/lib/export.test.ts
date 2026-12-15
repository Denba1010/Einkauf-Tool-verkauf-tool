import 'fake-indexeddb/auto'
import JSZip from 'jszip'
import { beforeEach, describe, expect, it } from 'vitest'
import * as db from '../db/db'
import { buildBackup, buildTaxCsv, buildTaxZip, restoreBackup } from './export'
import type { Item, Purchase } from './types'

const p: Purchase = {
  id: 'p1', date: '2026-03-01', seller: 'Bibo Deals GmbH', platform: 'TikTok Shop', orderId: '577008367238355668',
  itemsCents: 2682, shippingCents: 0, totalCents: 2682, imageIds: ['img1'], note: '', createdAt: 1,
}
const item: Item = {
  id: 'i1', purchaseId: 'p1', name: 'FAVELA; Sweater', category: 'Sweater', size: 'L', costCents: 2682,
  status: 'verkauft', statusDate: '2026-04-02', imageIds: [], createdAt: 1,
  sale: { priceCents: 4000, costsCents: 0, date: '2026-04-02', platform: 'Vinted' },
}

beforeEach(async () => {
  await db.replaceAll({ version: 1, purchases: [], items: [], settings: null, images: [] })
})

describe('buildTaxCsv', () => {
  const csv = buildTaxCsv([p], [item], 2026)
  const lines = csv.replace('﻿', '').trim().split('\r\n')
  it('beginnt mit BOM und Kopfzeile', () => {
    expect(csv.startsWith('﻿')).toBe(true)
    expect(lines[0]).toBe('Typ;Datum;Belegnr;Händler/Plattform;Artikel;Kategorie;Betrag;Versand/Kosten;Gesamt;Gewinn;Belegdatei')
  })
  it('Einkauf und Verkauf mit deutschem Zahlenformat', () => {
    expect(lines[1]).toBe('Einkauf;2026-03-01;577008367238355668;Bibo Deals GmbH;"FAVELA; Sweater";Sweater;26,82;0,00;26,82;;belege/2026-03-01_577008367238355668_1.jpg')
    expect(lines[2]).toBe('Verkauf;2026-04-02;577008367238355668;Vinted;"FAVELA; Sweater";Sweater;40,00;0,00;40,00;13,18;')
  })
  it('nur das gewählte Jahr', () => {
    expect(buildTaxCsv([p], [item], 2025).trim().split('\r\n').length).toBe(1)
  })
})

describe('Steuer-ZIP', () => {
  it('enthält CSV und Belegbilder', async () => {
    await db.savePurchaseWithItems(p, [item], [{ id: 'img1', blob: new Blob(['bild'], { type: 'image/jpeg' }) }])
    const zip = await JSZip.loadAsync(await (await buildTaxZip(2026)).arrayBuffer())
    expect(Object.keys(zip.files)).toContain('belege/2026-03-01_577008367238355668_1.jpg')
    expect(Object.keys(zip.files)).toContain('einkauf-verkauf-2026.csv')
  })
})

describe('Backup', () => {
  it('stellt Daten und Bilder wieder her', async () => {
    await db.savePurchaseWithItems(p, [item], [{ id: 'img1', blob: new Blob(['bild'], { type: 'image/jpeg' }) }])
    const backup = await buildBackup()
    await db.replaceAll({ version: 1, purchases: [], items: [], settings: null, images: [] })
    await restoreBackup(backup)
    expect(await db.listItems()).toEqual([item])
    expect(await (await db.getImage('img1'))!.text()).toBe('bild')
  })
  it('kaputte Datei: Fehler und Daten bleiben', async () => {
    await db.savePurchaseWithItems(p, [item], [])
    await expect(restoreBackup(new Blob(['kein zip']))).rejects.toThrow('Ungültige Backup-Datei')
    expect((await db.listItems()).length).toBe(1)
  })
})
