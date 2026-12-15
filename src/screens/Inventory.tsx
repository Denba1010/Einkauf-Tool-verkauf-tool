import { useState } from 'preact/hooks'
import { formatEuro } from '../lib/money'
import { STATUSES, STATUS_LABEL, type Item } from '../lib/types'
import { inventoryFilter, items, purchaseById, push } from '../state'
import { IconBox, IconSearch } from '../ui/icons'
import { Group, Row, Screen, Thumb } from '../ui/kit'
import { openCapture } from '../ui/TabBar'

export function itemThumbId(i: Item): string | undefined {
  return i.imageIds[0] ?? purchaseById.value.get(i.purchaseId ?? '')?.imageIds[0]
}

export function Inventory() {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('alle')
  const f = inventoryFilter.value
  const all = items.value
  const cats = [...new Set(all.map((i) => i.category))].sort()
  const needle = q.trim().toLowerCase()
  const shown = all.filter(
    (i) =>
      (f === 'alle' ? i.status !== 'verkauft' : i.status === f) &&
      (cat === 'alle' || i.category === cat) &&
      (!needle || `${i.name} ${i.size} ${i.category}`.toLowerCase().includes(needle)),
  )
  const count = (s: string) => (s === 'alle' ? all.filter((i) => i.status !== 'verkauft').length : all.filter((i) => i.status === s).length)

  return (
    <Screen title="Bestand" root>
      <div class="search">
        <IconSearch />
        <input type="search" placeholder="Suchen" value={q} onInput={(e) => setQ(e.currentTarget.value)} aria-label="Bestand durchsuchen" />
      </div>
      <div class="chips" role="group" aria-label="Status">
        {['alle', ...STATUSES].map((s) => (
          <button key={s} class={`chip${f === s ? ' on' : ''}`} aria-pressed={f === s} onClick={() => (inventoryFilter.value = s)}>
            {s === 'alle' ? 'Auf Lager' : STATUS_LABEL[s as keyof typeof STATUS_LABEL]} <span class="count">{count(s)}</span>
          </button>
        ))}
      </div>
      {cats.length > 1 && (
        <div class="chips" role="group" aria-label="Kategorie">
          {['alle', ...cats].map((c) => (
            <button key={c} class={`chip${cat === c ? ' on' : ''}`} aria-pressed={cat === c} onClick={() => setCat(c)}>
              {c === 'alle' ? 'Alle Kategorien' : c}
            </button>
          ))}
        </div>
      )}
      {all.length === 0 ? (
        <div class="empty">
          <IconBox />
          <div class="empty-title">Noch kein Bestand</div>
          <p>Scanne einen Bestell-Screenshot oder trage Ware von Hand ein.</p>
          <button class="btn" style={{ maxWidth: 260, margin: '20px auto 0' }} onClick={openCapture}>Einkauf erfassen</button>
        </div>
      ) : shown.length === 0 ? (
        <div class="empty"><div class="empty-title">Nichts gefunden</div></div>
      ) : (
        <Group>
          {shown.map((i) => (
            <Row key={i.id} thumb={<Thumb id={itemThumbId(i)} />} title={i.name || 'Ohne Namen'}
              sub={<><span class={`badge ${i.status}`}>{STATUS_LABEL[i.status]}</span> {i.category}{i.size ? ` · Gr. ${i.size}` : ''}</>}
              value={formatEuro(i.costCents)} onClick={() => push({ name: 'item', id: i.id })} />
          ))}
        </Group>
      )}
    </Screen>
  )
}
