import { useEffect, useMemo, useState } from 'preact/hooks'
import * as db from '../db/db'
import { centsToInput, formatEuro, inputToCents } from '../lib/money'
import { prepareReceipt } from '../lib/ocr'
import type { Draft } from '../lib/parse'
import { splitCost } from '../lib/split'
import { STATUSES, STATUS_LABEL, newId, today, type Item, type Purchase, type Status } from '../lib/types'
import { items, pop, purchaseById, reload, settings, showToast } from '../state'
import { IconPlus } from '../ui/icons'
import { Field, Group, Row, Screen, StoredImage, pickFile } from '../ui/kit'

interface Line {
  id?: string
  name: string
  category: string
  size: string
  cost: string // nur bei manual relevant
  manual: boolean
  catTouched?: boolean
}

/** Kosten der Artikel: manuell gesetzte bleiben, der Rest wird gleichmäßig verteilt. */
export function lineCosts(lines: { cost: string; manual: boolean }[], totalCents: number): number[] {
  if (lines.length === 1) return [totalCents]
  const manualSum = lines.reduce((s, l) => s + (l.manual ? inputToCents(l.cost) ?? 0 : 0), 0)
  const autos = splitCost(Math.max(0, totalCents - manualSum), lines.filter((l) => !l.manual).length)
  let k = 0
  return lines.map((l) => (l.manual ? inputToCents(l.cost) ?? 0 : autos[k++]))
}

export function PurchaseForm(props: {
  editId?: string
  draft?: Draft
  image?: Blob
  defaultStatus?: Status
  title?: string
  step?: string
  onDone?: () => void
  onCancel?: () => void
}) {
  const edit = props.editId ? purchaseById.value.get(props.editId) : undefined
  const editItems = edit ? items.value.filter((i) => i.purchaseId === edit.id) : []
  const d = props.draft
  const cats = settings.value.categories
  const guessCat = (name: string) => cats.find((c) => name.toLowerCase().includes(c.toLowerCase().replace(/(en|s|n)$/, ''))) ??
    (/sweat|hoodie|pullover/i.test(name) ? cats.find((c) => /sweat|hood/i.test(c)) : /sneaker|schuh|item as shown/i.test(name) ? cats.find((c) => /sneaker/i.test(c)) : undefined) ??
    cats[cats.length - 1]

  const [seller, setSeller] = useState(edit?.seller ?? d?.seller ?? '')
  const [platform, setPlatform] = useState(edit?.platform ?? 'TikTok Shop')
  const [orderId, setOrderId] = useState(edit?.orderId ?? d?.orderId ?? '')
  const [date, setDate] = useState(edit?.date ?? d?.date ?? today())
  const [itemsIn, setItemsIn] = useState(centsToInput(edit?.itemsCents ?? d?.itemsCents))
  const [shipIn, setShipIn] = useState(centsToInput(edit?.shippingCents ?? d?.shippingCents ?? 0))
  const [note, setNote] = useState(edit?.note ?? '')
  const [status, setStatus] = useState<Status>(props.defaultStatus ?? 'bestellt')
  const [lines, setLines] = useState<Line[]>(
    edit
      ? editItems.map((i) => ({ id: i.id, name: i.name, category: i.category, size: i.size, cost: centsToInput(i.costCents), manual: true }))
      : [{ name: d?.name ?? '', category: guessCat(d?.name ?? ''), size: d?.size ?? '', cost: '', manual: false }],
  )
  const [newImages, setNewImages] = useState<Blob[]>(props.image ? [props.image] : [])
  const [dup, setDup] = useState<Purchase | undefined>()
  const check = new Set(d?.check ?? [])

  useEffect(() => {
    let alive = true
    db.findPurchaseByOrderId(orderId.trim()).then((p) => alive && setDup(p && p.id !== edit?.id ? p : undefined))
    return () => { alive = false }
  }, [orderId])

  const itemsCents = inputToCents(itemsIn)
  const shipCents = inputToCents(shipIn) ?? 0
  const total = (itemsCents ?? 0) + shipCents
  const costs = useMemo(() => lineCosts(lines, total), [lines, total])
  const costSum = costs.reduce((a, b) => a + b, 0)
  const valid = itemsCents != null && lines.length > 0 && lines.every((l) => l.name.trim()) && /^\d{4}-\d{2}-\d{2}$/.test(date) && costSum === total
  const imageUrls = useMemo(() => newImages.map((b) => URL.createObjectURL(b)), [newImages])
  useEffect(() => () => imageUrls.forEach(URL.revokeObjectURL), [imageUrls])

  const setLine = (i: number, patch: Partial<Line>) => setLines(lines.map((l, k) => (k === i ? { ...l, ...patch } : l)))
  const addLine = () => setLines([...lines.map((l) => (edit ? l : { ...l })), { name: '', category: lines[0]?.category ?? cats[0], size: '', cost: '', manual: false }])
  const removeLine = (i: number) => {
    const old = editItems.find((it) => it.id === lines[i].id)
    if (old?.sale && !confirm(`„${old.name}“ wurde schon verkauft. Beim Sichern wird der Verkauf mit gelöscht. Trotzdem entfernen?`)) return
    setLines(lines.filter((_, k) => k !== i))
  }
  const resetSplit = () => setLines(lines.map((l) => ({ ...l, manual: false, cost: '' })))
  const addImage = async () => {
    const f = await pickFile('image/*')
    if (f) setNewImages([...newImages, await prepareReceipt(f)])
  }

  const save = async () => {
    if (!valid) return
    const now = Date.now()
    const pid = edit?.id ?? newId()
    const imgs = newImages.map((blob) => ({ id: newId(), blob }))
    const purchase: Purchase = {
      id: pid, date, seller: seller.trim(), platform: platform.trim() || 'TikTok Shop', orderId: orderId.trim(),
      itemsCents: itemsCents!, shippingCents: shipCents, totalCents: total,
      imageIds: [...(edit?.imageIds ?? []), ...imgs.map((i) => i.id)], note: note.trim(), createdAt: edit?.createdAt ?? now,
    }
    const its: Item[] = lines.map((l, k) => {
      const old = editItems.find((i) => i.id === l.id)
      return {
        id: old?.id ?? newId(), purchaseId: pid, name: l.name.trim(), category: l.category, size: l.size.trim(),
        costCents: costs[k], status: old?.status ?? status, statusDate: old?.statusDate ?? date,
        sale: old?.sale ?? null, imageIds: old?.imageIds ?? [], createdAt: old?.createdAt ?? now + k,
      }
    })
    const removed = editItems.filter((old) => !lines.some((l) => l.id === old.id)).map((i) => i.id)
    await db.savePurchaseWithItems(purchase, its, imgs, removed)
    await reload()
    showToast(edit ? 'Einkauf aktualisiert' : `${its.length} Artikel gespeichert`)
    props.onDone ? props.onDone() : pop()
  }

  return (
    <Screen title={props.title ?? (edit ? 'Einkauf bearbeiten' : 'Neuer Einkauf')} large={false}
      left={<button class="navbtn" onClick={props.onCancel ?? pop}>Abbrechen</button>}
      right={<button class="navbtn bold" disabled={!valid} onClick={save}>Sichern</button>}>
      {props.step && <div class="group-footer" style={{ textAlign: 'center', padding: '4px 0 12px' }}>{props.step}</div>}

      <div class="photos" style={{ paddingTop: 8 }}>
        {edit?.imageIds.map((i) => <StoredImage key={i} id={i} />)}
        {imageUrls.map((u) => <img key={u} src={u} alt="Beleg" />)}
        <button class="add" onClick={addImage} aria-label="Beleg hinzufügen"><IconPlus /></button>
      </div>

      <Group header="Einkauf">
        <Field label="Händler"><input value={seller} placeholder="z. B. PremiumSneakerClub" onInput={(e) => setSeller(e.currentTarget.value)} /></Field>
        <Field label="Plattform"><input value={platform} onInput={(e) => setPlatform(e.currentTarget.value)} /></Field>
        <Field label="Bestell-ID"><input value={orderId} inputMode="numeric" placeholder="optional" onInput={(e) => setOrderId(e.currentTarget.value)} /></Field>
        <Field label="Datum"><input type="date" value={date} onInput={(e) => setDate(e.currentTarget.value)} /></Field>
      </Group>
      {dup && <div class="warn" style={{ margin: '-18px 16px 18px' }}>Diese Bestell-ID gibt es schon (Einkauf vom {dup.date.split('-').reverse().join('.')}). Doppelt speichern?</div>}

      <Group header="Betrag" footer={check.has('totalCents') ? undefined : 'Gesamt = Artikel + Versand. Das wird auf die Artikel verteilt.'}>
        <Field label="Artikel" check={check.has('itemsCents')}><input inputMode="decimal" placeholder="0,00 €" value={itemsIn} onInput={(e) => setItemsIn(e.currentTarget.value)} /></Field>
        <Field label="Versand" check={check.has('shippingCents')}><input inputMode="decimal" placeholder="0,00 €" value={shipIn} onInput={(e) => setShipIn(e.currentTarget.value)} /></Field>
        <Row title={<b>Gesamt</b>} value={<b>{formatEuro(total)}</b>} />
      </Group>
      {check.has('totalCents') && <div class="warn" style={{ margin: '-18px 0 18px' }}>Betrag nicht sicher erkannt – bitte mit dem Screenshot vergleichen.</div>}

      {lines.map((l, i) => (
        <Group key={i} header={<><span>Artikel {lines.length > 1 ? i + 1 : ''}</span>{lines.length > 1 && <button class="navbtn" style={{ minHeight: 0, padding: 0, fontSize: 13, textTransform: 'none', color: 'var(--red-fill)' }} onClick={() => removeLine(i)}>Entfernen</button>}</>}>
          <Field label="Name"><input value={l.name} placeholder="z. B. Favela Hoodie" onInput={(e) => { const name = e.currentTarget.value; setLine(i, l.catTouched || l.id ? { name } : { name, category: guessCat(name) }) }} /></Field>
          <Field label="Kategorie">
            <select value={l.category} onChange={(e) => setLine(i, { category: e.currentTarget.value, catTouched: true })}>
              {cats.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Größe"><input value={l.size} placeholder="optional" onInput={(e) => setLine(i, { size: e.currentTarget.value })} /></Field>
          {lines.length > 1 || edit ? (
            <Field label="Anteil Kosten">
              <input inputMode="decimal" value={l.manual ? l.cost : centsToInput(costs[i])}
                onInput={(e) => setLine(i, { cost: e.currentTarget.value, manual: true })} />
            </Field>
          ) : null}
        </Group>
      ))}
      {costSum !== total && (
        <div class="warn" style={{ margin: '-18px 0 18px' }}>
          Summe der Anteile ({formatEuro(costSum)}) passt nicht zum Gesamtbetrag – so kann nicht gesichert werden. <button class="navbtn" style={{ minHeight: 0, padding: 0, fontSize: 13 }} onClick={resetSplit}>Gleichmäßig verteilen</button>
        </div>
      )}
      <div class="pad" style={{ marginBottom: 24 }}>
        <button class="btn secondary" onClick={addLine}><IconPlus /> Weiteren Artikel (Bundle)</button>
      </div>

      {!edit && (
        <Group header="Status der Artikel">
          {STATUSES.filter((s) => s !== 'verkauft' && s !== 'retoure').map((s) => (
            <Row key={s} title={STATUS_LABEL[s]} onClick={() => setStatus(s)} chevron={false}>
              {status === s && <span style={{ color: 'var(--tint)', fontWeight: 600 }}>✓</span>}
            </Row>
          ))}
        </Group>
      )}

      <Group header="Notiz">
        <label class="field stack"><textarea aria-label="Notiz" placeholder="optional" value={note} onInput={(e) => setNote(e.currentTarget.value)} /></label>
      </Group>
      <div class="pad"><button class="btn" disabled={!valid} onClick={save}>Sichern</button></div>
    </Screen>
  )
}
