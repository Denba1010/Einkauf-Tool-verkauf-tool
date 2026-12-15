import { sheet, switchTab, tab, stack, push, type Tab } from '../state'
import { IconBox, IconCamera, IconChart, IconMore, IconPencil, IconPlus, IconTag } from './icons'
import { Sheet, pickFile } from './kit'

const TABS: { id: Tab; label: string; Icon: typeof IconChart }[] = [
  { id: 'overview', label: 'Übersicht', Icon: IconChart },
  { id: 'inventory', label: 'Bestand', Icon: IconBox },
  { id: 'sales', label: 'Verkäufe', Icon: IconTag },
  { id: 'more', label: 'Mehr', Icon: IconMore },
]

export function openCapture() {
  sheet.value = (
    <Sheet title="Einkauf erfassen">
      <button class="choice" onClick={async () => {
        const file = await pickFile('image/*')
        sheet.value = null
        if (file) push({ name: 'capture', mode: 'scan', file })
      }}>
        <span class="choice-icon" style={{ background: 'var(--tint)' }}><IconCamera /></span>
        <span>
          <div class="choice-title">Screenshot scannen</div>
          <div class="choice-sub">Bestellung aus TikTok & Co. automatisch auslesen</div>
        </span>
      </button>
      <button class="choice" onClick={() => { sheet.value = null; push({ name: 'capture', mode: 'manual' }) }}>
        <span class="choice-icon" style={{ background: 'var(--green-fill)' }}><IconPencil /></span>
        <span>
          <div class="choice-title">Manuell hinzufügen</div>
          <div class="choice-sub">Ware, die du schon hast, oder Einkauf ohne Screenshot</div>
        </span>
      </button>
    </Sheet>
  )
}

export function TabBar() {
  const tabBtn = (t: (typeof TABS)[number]) => (
    <button key={t.id} class={`tab${tab.value === t.id ? ' active' : ''}`}
      aria-current={tab.value === t.id ? 'page' : undefined}
      onClick={() => (tab.value === t.id && stack.value.length === 0 ? window.scrollTo({ top: 0, behavior: 'smooth' }) : switchTab(t.id))}>
      <t.Icon />
      {t.label}
    </button>
  )
  return (
    <nav class="tabbar" aria-label="Hauptnavigation">
      {tabBtn(TABS[0])}
      {tabBtn(TABS[1])}
      <button class="tab-add" aria-label="Einkauf erfassen" onClick={openCapture}><IconPlus /></button>
      {tabBtn(TABS[2])}
      {tabBtn(TABS[3])}
    </nav>
  )
}
