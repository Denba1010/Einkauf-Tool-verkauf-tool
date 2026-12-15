import * as db from '../db/db'
import { formatEuro } from '../lib/money'
import { STATUS_LABEL } from '../lib/types'
import { items, pop, purchaseById, purchases, push, reload, showToast } from '../state'
import { Group, Row, Screen, StoredImage, Thumb, formatDate } from '../ui/kit'

export function PurchaseList() {
  return (
    <Screen title="Einkäufe" back="Mehr">
      {purchases.value.length === 0 ? <div class="empty">Noch keine Einkäufe.</div> : (
        <Group>
          {purchases.value.map((p) => (
            <Row key={p.id} thumb={<Thumb id={p.imageIds[0]} />} title={p.seller || 'Einkauf'}
              sub={`${formatDate(p.date)} · ${items.value.filter((i) => i.purchaseId === p.id).length} Artikel`}
              value={formatEuro(p.totalCents)} onClick={() => push({ name: 'purchase', id: p.id })} />
          ))}
        </Group>
      )}
    </Screen>
  )
}

export function PurchaseDetail({ id }: { id: string }) {
  const p = purchaseById.value.get(id)
  if (!p) return <Screen title="Einkauf" back="Zurück" large={false}><div class="empty">Einkauf nicht gefunden.</div></Screen>
  const its = items.value.filter((i) => i.purchaseId === id)
  const remove = async () => {
    if (!confirm(`Einkauf mit ${its.length} Artikel(n) und Belegen wirklich löschen?`)) return
    await db.deletePurchase(id)
    await reload()
    pop()
    showToast('Einkauf gelöscht')
  }
  return (
    <Screen title={p.seller || 'Einkauf'} back="Zurück" large={false}
      right={<button class="navbtn" onClick={() => push({ name: 'edit-purchase', id })}>Bearbeiten</button>}>
      {p.imageIds.length > 0 && (
        <div class="photos" style={{ paddingTop: 12 }}>{p.imageIds.map((i) => <StoredImage key={i} id={i} />)}</div>
      )}
      <Group header="Einkauf">
        <Row title="Datum" value={formatDate(p.date)} />
        <Row title="Händler" value={p.seller || '–'} />
        <Row title="Plattform" value={p.platform} />
        <Row title="Bestell-ID" value={p.orderId || '–'} />
        <Row title="Artikel" value={formatEuro(p.itemsCents)} />
        <Row title="Versand" value={formatEuro(p.shippingCents)} />
        <Row title={<b>Gesamt</b>} value={<b>{formatEuro(p.totalCents)}</b>} />
        {p.note && <Row title="Notiz" sub={p.note} />}
      </Group>
      <Group header={`Artikel (${its.length})`}>
        {its.map((i) => (
          <Row key={i.id} title={i.name} sub={`${STATUS_LABEL[i.status]} · ${i.category}${i.size ? ` · Gr. ${i.size}` : ''}`}
            value={formatEuro(i.costCents)} onClick={() => push({ name: 'item', id: i.id })} />
        ))}
      </Group>
      <Group><Row title="Einkauf löschen" class="danger" onClick={remove} chevron={false} /></Group>
    </Screen>
  )
}
