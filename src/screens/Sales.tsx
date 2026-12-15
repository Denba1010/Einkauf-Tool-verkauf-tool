import { formatEuro } from '../lib/money'
import { itemProfit } from '../lib/types'
import { items, push } from '../state'
import { IconTag } from '../ui/icons'
import { Group, Row, Screen, Thumb, formatDate, monthName } from '../ui/kit'
import { itemThumbId } from './Inventory'

export function Sales() {
  const sold = items.value.filter((i) => i.sale).sort((a, b) => b.sale!.date.localeCompare(a.sale!.date))
  const groups = new Map<string, typeof sold>()
  for (const i of sold) {
    const k = i.sale!.date.slice(0, 7)
    groups.set(k, [...(groups.get(k) ?? []), i])
  }
  return (
    <Screen title="Verkäufe" root>
      {sold.length === 0 ? (
        <div class="empty">
          <IconTag />
          <div class="empty-title">Noch keine Verkäufe</div>
          <p>Öffne einen Artikel im Bestand und tippe auf „Als verkauft markieren“.</p>
        </div>
      ) : (
        [...groups].map(([k, list]) => {
          const profit = list.reduce((s, i) => s + (itemProfit(i) ?? 0), 0)
          return (
            <Group key={k} header={<><span>{monthName(+k.slice(5) - 1)} {k.slice(0, 4)}</span><span class="num">Gewinn {formatEuro(profit)}</span></>}>
              {list.map((i) => {
                const p = itemProfit(i) ?? 0
                return (
                  <Row key={i.id} thumb={<Thumb id={itemThumbId(i)} />} title={i.name}
                    sub={`${formatDate(i.sale!.date)} · ${i.sale!.platform} · ${formatEuro(i.sale!.priceCents)}`}
                    value={<span class={p >= 0 ? 'pos' : 'neg'}>{p >= 0 ? '+' : ''}{formatEuro(p)}</span>}
                    onClick={() => push({ name: 'item', id: i.id })} />
                )
              })}
            </Group>
          )
        })
      )}
    </Screen>
  )
}
