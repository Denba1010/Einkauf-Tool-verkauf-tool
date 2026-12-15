import JSZip from 'jszip'
import * as db from '../db/db'
import { itemProfit, type Item, type Purchase } from './types'

const HEADER = 'Typ;Datum;Belegnr;Händler/Plattform;Artikel;Kategorie;Betrag;Versand/Kosten;Gesamt;Gewinn;Belegdatei'

const num = (c: number) => (c / 100).toFixed(2).replace('.', ',')
const cell = (v: string) => (/[;"\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)

function extOf(type: string) {
  return type === 'image/png' ? 'png' : 'jpg'
}

export function receiptName(p: Purchase, index: number, type = 'image/jpeg'): string {
  const id = p.orderId || p.id.slice(0, 8)
  return `belege/${p.date}_${id}_${index + 1}.${extOf(type)}`
}

export function buildTaxCsv(purchases: Purchase[], items: Item[], year: number, imageTypes: Record<string, string> = {}): string {
  const y = String(year)
  const rows: { date: string; line: string }[] = []
  const byId = new Map(purchases.map((p) => [p.id, p]))
  for (const p of purchases) {
    if (!p.date.startsWith(y)) continue
    const its = items.filter((i) => i.purchaseId === p.id)
    const cats = [...new Set(its.map((i) => i.category))]
    const files = p.imageIds.map((id, n) => receiptName(p, n, imageTypes[id])).join(', ')
    rows.push({
      date: p.date,
      line: ['Einkauf', p.date, p.orderId, p.seller, its.map((i) => i.name).join(', '), cats.join(', '),
        num(p.itemsCents), num(p.shippingCents), num(p.totalCents), '', files].map(cell).join(';'),
    })
  }
  for (const i of items) {
    if (!i.sale || i.status === 'retoure' || !i.sale.date.startsWith(y)) continue
    const s = i.sale
    rows.push({
      date: s.date,
      line: ['Verkauf', s.date, byId.get(i.purchaseId ?? '')?.orderId ?? '', s.platform, i.name, i.category,
        num(s.priceCents), num(s.costsCents), num(s.priceCents - s.costsCents), num(itemProfit(i) ?? 0), ''].map(cell).join(';'),
    })
  }
  rows.sort((a, b) => a.date.localeCompare(b.date))
  return '﻿' + [HEADER, ...rows.map((r) => r.line)].join('\r\n') + '\r\n'
}

export async function buildTaxZip(year: number): Promise<Blob> {
  const [purchases, items] = await Promise.all([db.listPurchases(), db.listItems()])
  const zip = new JSZip()
  const types: Record<string, string> = {}
  for (const p of purchases.filter((p) => p.date.startsWith(String(year)))) {
    for (const [n, id] of p.imageIds.entries()) {
      const blob = await db.getImage(id)
      if (!blob) continue
      types[id] = blob.type
      zip.file(receiptName(p, n, blob.type), await blob.arrayBuffer())
    }
  }
  zip.file(`einkauf-verkauf-${year}.csv`, buildTaxCsv(purchases, items, year, types))
  return zip.generateAsync({ type: 'blob' })
}

export async function buildBackup(): Promise<Blob> {
  const data = await db.exportAll()
  const zip = new JSZip()
  const images = []
  for (const img of data.images) {
    images.push({ id: img.id, type: img.blob.type })
    zip.file(`images/${img.id}`, await img.blob.arrayBuffer())
  }
  zip.file('data.json', JSON.stringify({ ...data, images }))
  return zip.generateAsync({ type: 'blob' })
}

export async function restoreBackup(file: Blob): Promise<void> {
  let data: db.BackupData
  try {
    const zip = await JSZip.loadAsync(await file.arrayBuffer())
    const json = JSON.parse(await zip.file('data.json')!.async('string'))
    if (json.version !== 1 || !Array.isArray(json.purchases) || !Array.isArray(json.items)) throw new Error()
    const images = []
    for (const img of json.images as { id: string; type: string }[]) {
      const bytes = await zip.file(`images/${img.id}`)?.async('arraybuffer')
      if (bytes) images.push({ id: img.id, blob: new Blob([bytes], { type: img.type }) })
    }
    data = { ...json, images }
  } catch {
    throw new Error('Ungültige Backup-Datei')
  }
  await db.replaceAll(data)
}
