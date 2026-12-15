import { useState } from 'preact/hooks'
import * as db from '../db/db'
import { centsToInput, formatEuro, inputToCents } from '../lib/money'
import { prepareReceipt } from '../lib/ocr'
import { STATUSES, STATUS_LABEL, itemProfit, newId, today, type Item, type Status } from '../lib/types'
import { items, pop, purchaseById, push, reload, settings, sheet, showToast } from '../state'
import { IconCheck, IconPlus } from '../ui/icons'
import { Field, Group, Row, Screen, Sheet, StoredImage, formatDate, pickFile } from '../ui/kit'

async function save(item: Item) {
  await db.putItem(item)
  await reload()
}

function SellSheet({ item }: { item: Item }) {
  const [price, setPrice] = useState(centsToInput(item.sale?.priceCents))
  const [costs, setCosts] = useState(centsToInput(item.sale?.costsCents ?? 0))
  const [date, setDate] = useState(item.sale?.date ?? today())
  const [platform, setPlatform] = useState(item.sale?.platform ?? 'Vinted')
  const p = inputToCents(price)
  const c = inputToCents(costs) ?? 0
  const profit = p == null ? null : p - c - item.costCents
  const okDate = /^\d{4}-\d{2}-\d{2}$/.test(date)
  const submit = async () => {
    if (p == null || !okDate) return
    await save({ ...item, status: 'verkauft', statusDate: date, sale: { priceCents: p, costsCents: c, date, platform: platform.trim() || 'Vinted' } })
    sheet.value = null
    showToast('Als verkauft gespeichert')
  }
  return (
    <Sheet title="Verkauf eintragen">
      <Group footer="Kosten: z. B. Versand, den du selbst zahlst, oder Gebühren.">
        <Field label="Verkaufspreis"><input inputMode="decimal" placeholder="0,00 €" value={price} onInput={(e) => setPrice(e.currentTarget.value)} autoFocus /></Field>
        <Field label="Kosten"><input inputMode="decimal" placeholder="0,00 €" value={costs} onInput={(e) => setCosts(e.currentTarget.value)} /></Field>
        <Field label="Datum"><input type="date" value={date} onInput={(e) => setDate(e.currentTarget.value)} /></Field>
        <Field label="Plattform"><input value={platform} onInput={(e) => setPlatform(e.currentTarget.value)} /></Field>
      </Group>
      <Group>
        <Row title="Einkaufspreis" value={formatEuro(item.costCents)} />
        <Row title={<b>Gewinn</b>} value={profit == null ? '–' : <b class={profit >= 0 ? 'pos' : 'neg'}>{formatEuro(profit)}</b>} />
      </Group>
      <div class="pad"><button class="btn" disabled={p == null || !okDate} onClick={submit}>Verkauf sichern</button></div>
    </Sheet>
  )
}

export function ItemDetail({ id }: { id: string }) {
  const item = items.value.find((i) => i.id === id)
  if (!item) return <Screen title="Artikel" back="Zurück" large={false}><div class="empty">Artikel nicht gefunden.</div></Screen>
  const purchase = purchaseById.value.get(item.purchaseId ?? '')
  const profit = itemProfit(item)
  const update = (patch: Partial<Item>) => save({ ...item, ...patch })
  const setStatus = (s: Status) => {
    if (s === 'verkauft') return (sheet.value = <SellSheet item={item} />)
    if (item.sale && s !== 'retoure' && !confirm(`Der Verkauf (${formatEuro(item.sale.priceCents)}) wird entfernt. Fortfahren?`)) return
    update({ status: s, statusDate: today(), sale: s === 'retoure' ? item.sale : null })
  }
  const addPhoto = async () => {
    const f = await pickFile('image/*')
    if (!f) return
    const imgId = newId()
    await db.putImage(imgId, await prepareReceipt(f))
    update({ imageIds: [...item.imageIds, imgId] })
  }
  const remove = async () => {
    if (!confirm(`„${item.name}“ wirklich löschen?`)) return
    await db.deleteItem(item.id)
    await reload()
    pop()
    showToast('Artikel gelöscht')
  }

  return (
    <Screen title={item.name || 'Artikel'} back="Zurück" large={false}>
      <div class="photos" style={{ paddingTop: 12 }}>
        {[...item.imageIds, ...(purchase?.imageIds ?? [])].map((img) => <StoredImage key={img} id={img} />)}
        <button class="add" onClick={addPhoto} aria-label="Foto hinzufügen"><IconPlus /></button>
      </div>

      <Group header="Artikel">
        <Field label="Name"><input value={item.name} onChange={(e) => update({ name: e.currentTarget.value })} /></Field>
        <Field label="Kategorie">
          <select value={item.category} onChange={(e) => update({ category: e.currentTarget.value })}>
            {[...new Set([...settings.value.categories, item.category])].map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Größe"><input value={item.size} onChange={(e) => update({ size: e.currentTarget.value })} /></Field>
        <Field label="Einkaufspreis">
          <input inputMode="decimal" value={centsToInput(item.costCents)}
            onChange={(e) => update({ costCents: inputToCents(e.currentTarget.value) ?? item.costCents })} />
        </Field>
      </Group>

      <Group header="Status" footer={`Seit ${formatDate(item.statusDate)}`}>
        {STATUSES.map((s) => (
          <Row key={s} title={STATUS_LABEL[s]} onClick={() => setStatus(s)} chevron={false}>
            {item.status === s && <IconCheck class="check" />}
          </Row>
        ))}
      </Group>

      {item.sale ? (
        <Group header="Verkauf">
          {item.status === 'retoure' && <Row title="Retoure" sub="Zählt nicht als Einnahme und nicht im Steuer-Export." />}
          <Row title="Verkauft am" value={`${formatDate(item.sale.date)} · ${item.sale.platform}`} />
          <Row title="Verkaufspreis" value={formatEuro(item.sale.priceCents)} />
          <Row title="Kosten" value={formatEuro(item.sale.costsCents)} />
          <Row title={<b>Gewinn</b>} value={<b class={(profit ?? 0) >= 0 ? 'pos' : 'neg'}>{formatEuro(profit ?? 0)}</b>} />
          <Row title="Verkauf bearbeiten" class="action" onClick={() => (sheet.value = <SellSheet item={item} />)} chevron={false} />
        </Group>
      ) : (
        <div class="pad" style={{ marginBottom: 24 }}>
          <button class="btn" onClick={() => (sheet.value = <SellSheet item={item} />)}>Als verkauft markieren</button>
        </div>
      )}

      {purchase && (
        <Group header="Einkauf">
          <Row title={purchase.seller || 'Einkauf'} sub={`${formatDate(purchase.date)}${purchase.orderId ? ` · ${purchase.orderId}` : ''}`}
            value={formatEuro(purchase.totalCents)} onClick={() => push({ name: 'purchase', id: purchase.id })} />
        </Group>
      )}

      <Group><Row title="Artikel löschen" class="danger" onClick={remove} chevron={false} /></Group>
    </Screen>
  )
}
