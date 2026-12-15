import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { getImage } from '../db/db'
import { pop, sheet, viewer } from '../state'
import { Chevron, ChevronLeft, IconPhoto } from './icons'

export function Screen(props: {
  title: string
  large?: boolean
  back?: string | false
  left?: ComponentChildren
  right?: ComponentChildren
  root?: boolean
  children: ComponentChildren
}) {
  const sentinel = useRef<HTMLDivElement>(null)
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const el = sentinel.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setScrolled(!e.isIntersecting), { rootMargin: '-52px 0px 0px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const large = props.large !== false
  return (
    <div class={`screen${props.root ? ' root' : ''}`}>
      <header class={`navbar${scrolled ? ' scrolled' : ''}${large ? '' : ' inline'}`}>
        <div class="navbar-row">
          <div class="navbar-left">
            {props.left ?? (props.back !== undefined && props.back !== false && (
              <button class="navbtn" onClick={pop}><ChevronLeft /> {props.back}</button>
            ))}
          </div>
          <div class="navbar-title">{props.title}</div>
          <div class="navbar-right">{props.right}</div>
        </div>
      </header>
      {large && <h1 class="large-title">{props.title}</h1>}
      <div ref={sentinel} style={{ height: large ? 0 : 1 }} />
      <main>{props.children}</main>
    </div>
  )
}

export function Group(props: { header?: ComponentChildren; footer?: ComponentChildren; children: ComponentChildren }) {
  return (
    <section class="group">
      {props.header && <div class="group-header">{props.header}</div>}
      <div class="list">{props.children}</div>
      {props.footer && <div class="group-footer">{props.footer}</div>}
    </section>
  )
}

export function Row(props: {
  title: ComponentChildren
  sub?: ComponentChildren
  value?: ComponentChildren
  thumb?: ComponentChildren
  onClick?: () => void
  chevron?: boolean
  class?: string
  children?: ComponentChildren
}) {
  const body = (
    <>
      {props.thumb}
      <div class="row-main">
        <div class="row-title">{props.title}</div>
        {props.sub && <div class="row-sub">{props.sub}</div>}
      </div>
      {props.value !== undefined && <div class="row-value num">{props.value}</div>}
      {props.children}
      {props.onClick && props.chevron !== false && <Chevron />}
    </>
  )
  const cls = `row${props.thumb ? ' has-thumb' : ''} ${props.class ?? ''}`
  return props.onClick ? <button class={cls} onClick={props.onClick}>{body}</button> : <div class={cls}>{body}</div>
}

export function Field(props: {
  label: string
  check?: boolean
  children: ComponentChildren
  stack?: boolean
}) {
  return (
    <label class={`field${props.check ? ' check-me' : ''}${props.stack ? ' stack' : ''}`}>
      <label>{props.label}</label>
      {props.check && <span class="hint">bitte prüfen</span>}
      {props.children}
    </label>
  )
}

export function useImageUrl(id: string | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!id) return setUrl(null)
    let u: string | null = null
    let alive = true
    getImage(id).then((b) => {
      if (b && alive) setUrl((u = URL.createObjectURL(b)))
    })
    return () => {
      alive = false
      if (u) URL.revokeObjectURL(u)
    }
  }, [id])
  return url
}

export function Thumb({ id }: { id?: string }) {
  const url = useImageUrl(id)
  return url ? <img class="thumb" src={url} alt="" /> : <div class="thumb"><IconPhoto /></div>
}

export function StoredImage({ id, class: cls }: { id: string; class?: string }) {
  const url = useImageUrl(id)
  return url ? (
    <button onClick={() => (viewer.value = url)} aria-label="Bild vergrößern">
      <img src={url} alt="Beleg" class={cls} />
    </button>
  ) : null
}

export function Sheet(props: { title?: string; children: ComponentChildren }) {
  return (
    <>
      <div class="sheet-backdrop" onClick={() => (sheet.value = null)} />
      <div class="sheet" role="dialog" aria-modal="true" aria-label={props.title}>
        <div class="sheet-grabber" />
        {props.title && <div class="sheet-title">{props.title}</div>}
        {props.children}
      </div>
    </>
  )
}

/**
 * Datei teilen (iPhone: „In Dateien sichern“). Gibt true zurück, wenn die Datei
 * sicher gespeichert wurde – nur dann darf z. B. das Backup-Datum gesetzt werden.
 */
export async function saveFile(blob: Blob, name: string): Promise<boolean> {
  const file = new File([blob], name, { type: blob.type || 'application/zip' })
  const share = () => navigator.share({ files: [file] }).then(() => true)
  if (navigator.canShare?.({ files: [file] })) {
    try {
      return await share()
    } catch (e) {
      const err = (e as Error).name
      if (err === 'AbortError') return false
      if (err === 'NotAllowedError') {
        // Das Erstellen hat zu lange gedauert – iOS verlangt einen neuen Tipp zum Teilen.
        return new Promise<boolean>((resolve) => {
          const done = (ok: boolean) => { sheet.value = null; resolve(ok) }
          sheet.value = (
            <Sheet title="Datei ist bereit">
              <div class="pad stack-gap">
                <button class="btn" onClick={() => share().then(done, () => done(false))}>{name} sichern</button>
                <button class="btn secondary" onClick={() => done(false)}>Abbrechen</button>
              </div>
            </Sheet>
          )
        })
      }
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
  await new Promise((r) => setTimeout(r, 800))
  return confirm(`Wurde „${name}“ gespeichert?`)
}

export function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept
    let settled = false
    const finish = (f: File | null) => {
      if (settled) return
      settled = true
      window.removeEventListener('focus', onFocus)
      resolve(f)
    }
    // Fallback für Browser ohne „cancel“-Ereignis: nach Rückkehr ins Fenster ohne Datei abbrechen.
    const onFocus = () => setTimeout(() => finish(input.files?.[0] ?? null), 1000)
    input.onchange = () => finish(input.files?.[0] ?? null)
    input.addEventListener('cancel', () => finish(null))
    window.addEventListener('focus', onFocus)
    input.click()
  })
}

export const monthName = (m: number) =>
  ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'][m]

export const formatDate = (d: string) => {
  const [y, m, day] = d.split('-')
  return `${day}.${m}.${y}`
}
