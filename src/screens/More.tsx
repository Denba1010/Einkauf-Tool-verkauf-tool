import { useState } from 'preact/hooks'
import * as db from '../db/db'
import { buildBackup, buildTaxZip, restoreBackup } from '../lib/export'
import { items, purchases, push, reload, settings, showToast } from '../state'
import { IconDoc, IconPlus, IconRestore, IconShare } from '../ui/icons'
import { Group, Row, Screen, formatDate, pickFile, saveFile } from '../ui/kit'

export function More() {
  const years = [...new Set([new Date().getFullYear(), ...purchases.value.map((p) => +p.date.slice(0, 4)),
    ...items.value.filter((i) => i.sale).map((i) => +i.sale!.date.slice(0, 4))])].sort((a, b) => b - a)
  const [year, setYear] = useState(years[0])
  const [busy, setBusy] = useState(false)
  const last = settings.value.lastBackup
  const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    try { await fn() } catch (e) { alert((e as Error).message) } finally { setBusy(false) }
  }
  const exportTax = () => run(async () => {
    await saveFile(await buildTaxZip(year), `steuer-${year}.zip`)
  })
  const backup = () => run(async () => {
    const d = new Date().toISOString().slice(0, 10)
    if (await saveFile(await buildBackup(), `einkauf-backup-${d}.zip`)) {
      await db.putSettings({ ...settings.value, lastBackup: Date.now() })
      await reload()
      showToast('Backup erstellt')
    }
  })
  const restore = () => run(async () => {
    const f = await pickFile('.zip,application/zip')
    if (!f) return
    if (!confirm('Alle aktuellen Daten werden durch das Backup ersetzt. Fortfahren?')) return
    await restoreBackup(f)
    await reload()
    showToast('Backup wiederhergestellt')
  })

  return (
    <Screen title="Mehr" root>
      <Group header="Daten">
        <Row title="Alle Einkäufe" value={purchases.value.length} onClick={() => push({ name: 'purchases' })} />
        <Row title="Kategorien" value={settings.value.categories.length} onClick={() => push({ name: 'categories' })} />
      </Group>

      <Group header="Steuer" footer="ZIP mit einer Excel-tauglichen CSV-Tabelle aller Einkäufe und Verkäufe des Jahres und allen Belegbildern – für EÜR oder Steuerberater.">
        <label class="field">
          <label>Jahr</label>
          <select value={year} onChange={(e) => setYear(+e.currentTarget.value)}>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
        <Row title="Steuer-Export erstellen" class="action" thumb={<span class="thumb" style={{ color: 'var(--tint)' }}><IconDoc /></span>} onClick={busy ? undefined : exportTax} chevron={false} />
      </Group>

      <Group header="Sicherung" footer={`Deine Daten liegen nur auf diesem iPhone. Speichere das Backup z. B. in iCloud Drive. Letztes Backup: ${last ? formatDate(new Date(last).toISOString().slice(0, 10)) : 'noch nie'}.`}>
        <Row title="Backup erstellen" class="action" thumb={<span class="thumb" style={{ color: 'var(--tint)' }}><IconShare /></span>} onClick={busy ? undefined : backup} chevron={false} />
        <Row title="Backup wiederherstellen" class="action" thumb={<span class="thumb" style={{ color: 'var(--tint)' }}><IconRestore /></span>} onClick={busy ? undefined : restore} chevron={false} />
      </Group>

      {!standalone && (
        <Group header="Als App installieren" footer="Danach startet die App wie jede andere vom Home-Bildschirm und funktioniert auch offline.">
          <Row title="1. In Safari auf „Teilen“ tippen" />
          <Row title="2. „Zum Home-Bildschirm“ wählen" />
          <Row title="3. „Hinzufügen“ tippen" />
        </Group>
      )}
      {busy && <div class="progress"><div class="spinner" /></div>}
    </Screen>
  )
}

export function Categories() {
  const [name, setName] = useState('')
  const cats = settings.value.categories
  const used = new Set(items.value.map((i) => i.category))
  const saveCats = async (c: string[]) => {
    await db.putSettings({ ...settings.value, categories: c })
    await reload()
  }
  const add = () => {
    const n = name.trim()
    if (!n || cats.includes(n)) return
    saveCats([...cats, n])
    setName('')
  }
  return (
    <Screen title="Kategorien" back="Mehr">
      <Group footer="Kategorien, die von Artikeln benutzt werden, können nicht gelöscht werden.">
        {cats.map((c) => (
          <Row key={c} title={c}>
            {!used.has(c) && cats.length > 1 && (
              <button class="navbtn" style={{ color: 'var(--red-fill)' }} onClick={() => saveCats(cats.filter((x) => x !== c))}>Löschen</button>
            )}
          </Row>
        ))}
      </Group>
      <Group header="Neue Kategorie">
        <div class="field">
          <input style={{ textAlign: 'left', color: 'var(--label)' }} placeholder="z. B. Jacken" value={name}
            onInput={(e) => setName(e.currentTarget.value)} onKeyDown={(e) => e.key === 'Enter' && add()} aria-label="Name der Kategorie" />
          <button class="navbtn bold" onClick={add} disabled={!name.trim()} aria-label="Kategorie hinzufügen"><IconPlus style={{ width: 22 }} /></button>
        </div>
      </Group>
    </Screen>
  )
}
