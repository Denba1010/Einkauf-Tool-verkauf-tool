import { useEffect, useState } from 'preact/hooks'
import { formatEuro } from '../lib/money'
import { prepareForOcr, prepareReceipt, recognize } from '../lib/ocr'
import { parseScreenshotText, type Draft } from '../lib/parse'
import { pop, stack } from '../state'
import { IconCamera } from '../ui/icons'
import { Group, Row, Screen, pickFile } from '../ui/kit'
import { PurchaseForm } from './PurchaseForm'

type Phase =
  | { k: 'pick' }
  | { k: 'reading'; progress: number; label: string }
  | { k: 'choose'; drafts: Draft[]; picked: boolean[]; image: Blob }
  | { k: 'review'; drafts: Draft[]; index: number; image: Blob }
  | { k: 'nothing'; image: Blob }

export function Capture({ mode }: { mode: 'scan' | 'manual' }) {
  if (mode === 'manual') return <PurchaseForm defaultStatus="angekommen" title="Manuell hinzufügen" />
  return <Scan />
}

function Scan() {
  const top = stack.value[stack.value.length - 1]
  const initialFile = top?.name === 'capture' ? top.file : undefined
  const [phase, setPhase] = useState<Phase>({ k: 'pick' })

  const read = async (file: File) => {
    try {
      setPhase({ k: 'reading', progress: 0, label: 'Bild wird vorbereitet …' })
      const [ocrImg, receipt] = await Promise.all([prepareForOcr(file), prepareReceipt(file)])
      setPhase({ k: 'reading', progress: 0.05, label: 'Texterkennung wird geladen …' })
      const text = await recognize(ocrImg, (p) => setPhase({ k: 'reading', progress: 0.1 + p * 0.9, label: 'Text wird gelesen …' }))
      const drafts = parseScreenshotText(text)
      if (drafts.length === 0) setPhase({ k: 'nothing', image: receipt })
      else if (drafts.length === 1) setPhase({ k: 'review', drafts, index: 0, image: receipt })
      else setPhase({ k: 'choose', drafts, picked: drafts.map(() => true), image: receipt })
    } catch (e) {
      alert(`Das Bild konnte nicht gelesen werden: ${(e as Error).message}`)
      setPhase({ k: 'pick' })
    }
  }
  const choose = async () => {
    const f = await pickFile('image/*')
    if (f) read(f)
  }
  useEffect(() => {
    if (initialFile) read(initialFile)
  }, [])

  if (phase.k === 'review') {
    const { drafts, index, image } = phase
    return (
      <PurchaseForm key={index} draft={drafts[index]} image={image} defaultStatus="bestellt" title="Einkauf prüfen"
        step={drafts.length > 1 ? `Bestellung ${index + 1} von ${drafts.length}` : 'Erkannte Werte prüfen und sichern'}
        onDone={() => (index + 1 < drafts.length ? setPhase({ ...phase, index: index + 1 }) : pop())}
        onCancel={() => (index + 1 < drafts.length && confirm('Diese Bestellung überspringen?') ? setPhase({ ...phase, index: index + 1 }) : pop())} />
    )
  }
  if (phase.k === 'nothing') {
    return <PurchaseForm image={phase.image} defaultStatus="bestellt" title="Einkauf erfassen"
      step="Auf dem Bild wurde keine Bestellung erkannt – bitte von Hand ausfüllen." />
  }

  return (
    <Screen title="Screenshot scannen" back="Zurück" large={false}>
      {phase.k === 'pick' && (
        <div class="empty">
          <IconCamera />
          <div class="empty-title">Bestell-Screenshot wählen</div>
          <p>Funktioniert mit TikTok-Shop-Bestellungen („Einzelheiten des Auftrags“) und Bestellbestätigungen im Händler-Chat.</p>
          <button class="btn" style={{ maxWidth: 260, margin: '20px auto 0' }} onClick={choose}>Foto auswählen</button>
        </div>
      )}
      {phase.k === 'reading' && (
        <div class="progress" role="status">
          <div class="spinner" />
          <div class="progress-track"><div class="progress-fill" style={{ width: `${Math.round(phase.progress * 100)}%` }} /></div>
          <div class="row-sub">{phase.label}</div>
        </div>
      )}
      {phase.k === 'choose' && (
        <>
          <div class="group-footer" style={{ padding: '8px 32px 16px', textAlign: 'center' }}>
            {phase.drafts.length} Bestellungen erkannt. Welche möchtest du übernehmen?
          </div>
          <Group>
            {phase.drafts.map((d, i) => (
              <Row key={i} title={d.name || 'Unbenannt'} sub={d.orderId || 'ohne Bestell-ID'}
                value={d.totalCents != null ? formatEuro(d.totalCents) : '–'}
                onClick={() => setPhase({ ...phase, picked: phase.picked.map((p, k) => (k === i ? !p : p)) })} chevron={false}>
                <span aria-label={phase.picked[i] ? 'ausgewählt' : 'nicht ausgewählt'}
                  style={{ width: 22, height: 22, borderRadius: 11, flex: 'none', display: 'grid', placeItems: 'center', color: '#fff', fontSize: 13,
                    background: phase.picked[i] ? 'var(--tint)' : 'transparent', border: phase.picked[i] ? 0 : '1.5px solid var(--label3)' }}>
                  {phase.picked[i] ? '✓' : ''}
                </span>
              </Row>
            ))}
          </Group>
          <div class="pad">
            <button class="btn" disabled={!phase.picked.some(Boolean)}
              onClick={() => setPhase({ k: 'review', drafts: phase.drafts.filter((_, i) => phase.picked[i]), index: 0, image: phase.image })}>
              Weiter
            </button>
          </div>
        </>
      )}
    </Screen>
  )
}
