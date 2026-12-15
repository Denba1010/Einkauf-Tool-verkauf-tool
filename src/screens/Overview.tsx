import { useState } from 'preact/hooks'
import { formatEuro } from '../lib/money'
import { inventoryValue, monthlySummary, statusCounts } from '../lib/stats'
import { STATUSES, STATUS_LABEL } from '../lib/types'
import { inventoryFilter, items, purchases, settings, switchTab } from '../state'
import { ChevronLeft, IconWarn } from '../ui/icons'
import { Group, Row, Screen, monthName } from '../ui/kit'

const DAY = 86_400_000

export function needsBackup(): boolean {
  if (purchases.value.length === 0 && items.value.length === 0) return false
  const last = settings.value.lastBackup
  return last == null || Date.now() - last > 30 * DAY
}

const signed = (c: number) => (c > 0 ? 'pos' : c < 0 ? 'neg' : '')

export function Overview() {
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const months = monthlySummary(purchases.value, items.value, year)
  const isThisYear = year === now.getFullYear()
  const cur = months[isThisYear ? now.getMonth() : 11]
  const total = months.reduce(
    (a, m) => ({ spent: a.spent + m.spentCents, rev: a.rev + m.revenueCents, profit: a.profit + m.profitCents }),
    { spent: 0, rev: 0, profit: 0 },
  )
  const counts = statusCounts(items.value)
  const maxAbs = Math.max(1, ...months.map((m) => Math.abs(m.profitCents)))
  const years = [...new Set([now.getFullYear(), ...purchases.value.map((p) => +p.date.slice(0, 4))])].sort()

  return (
    <Screen title="Übersicht" root>
      {needsBackup() && (
        <button class="banner" onClick={() => switchTab('more')}>
          <IconWarn />
          <span class="banner-text">
            <b>Backup fällig</b>
            Deine Daten liegen nur auf diesem iPhone. Sichere sie unter „Mehr“.
          </span>
        </button>
      )}

      <section class="card" aria-label="Aktueller Monat">
        <div class="card-label">Gewinn {monthName(cur.month)} {year}</div>
        <div class={`hero-number num ${signed(cur.profitCents)}`}>{formatEuro(cur.profitCents)}</div>
        <div class="stat-row">
          <div class="stat">
            <div class="card-label">Ausgaben</div>
            <div class="stat-value num">{formatEuro(cur.spentCents)}</div>
          </div>
          <div class="stat">
            <div class="card-label">Einnahmen</div>
            <div class="stat-value num">{formatEuro(cur.revenueCents)}</div>
          </div>
        </div>
      </section>

      <section class="card" aria-label="Jahr">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '-12px -8px 0 0' }}>
          <div class="card-label">Gewinn pro Monat</div>
          <div class="year-switch">
            <button aria-label="Vorheriges Jahr" disabled={year <= years[0]} onClick={() => setYear(year - 1)}><ChevronLeft /></button>
            <span class="num" style={{ fontWeight: 600 }}>{year}</span>
            <button aria-label="Nächstes Jahr" disabled={year >= years[years.length - 1]} onClick={() => setYear(year + 1)}>
              <ChevronLeft style={{ transform: 'scaleX(-1)' }} />
            </button>
          </div>
        </div>
        <div class="chart" role="img" aria-label={`Gewinn pro Monat ${year}`}>
          {months.map((m) => (
            <div key={m.month} class={`bar-col${isThisYear && m.month === now.getMonth() ? ' current' : ''}`}>
              <div class={`bar${m.profitCents < 0 ? ' neg' : m.profitCents === 0 ? ' zero' : ''}`}
                style={{ height: `${Math.max(2, (Math.abs(m.profitCents) / maxAbs) * 100)}px` }}
                title={`${monthName(m.month)}: ${formatEuro(m.profitCents)}`} />
              <span class="bar-label">{monthName(m.month)[0]}</span>
            </div>
          ))}
        </div>
      </section>

      <Group header={`Jahr ${year}`}>
        <Row title="Ausgaben" value={formatEuro(total.spent)} />
        <Row title="Einnahmen" value={formatEuro(total.rev)} />
        <Row title="Gewinn" value={<span class={signed(total.profit)}>{formatEuro(total.profit)}</span>} />
      </Group>

      <Group header="Bestand">
        <Row title="Bestandswert" sub="Einkaufswert aller nicht verkauften Artikel" value={formatEuro(inventoryValue(items.value))} />
        {STATUSES.map((s) => (
          <Row key={s} title={STATUS_LABEL[s]} value={counts[s]}
            onClick={() => { inventoryFilter.value = s; switchTab('inventory') }} />
        ))}
      </Group>
    </Screen>
  )
}
