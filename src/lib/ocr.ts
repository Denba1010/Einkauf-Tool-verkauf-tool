import type { Worker } from 'tesseract.js'

const base = () => new URL('ocr/', document.baseURI).href

let workerPromise: Promise<Worker> | null = null
let progressCb: ((p: number) => void) | undefined

function getWorker(): Promise<Worker> {
  workerPromise ??= import('tesseract.js').then(({ createWorker, OEM }) =>
    createWorker(['deu', 'eng'], OEM.LSTM_ONLY, {
      workerPath: base() + 'worker.min.js',
      corePath: base(),
      langPath: base().replace(/\/$/, ''),
      gzip: true,
      logger: (m) => {
        if (m.status === 'recognizing text') progressCb?.(m.progress)
      },
    }),
  )
  workerPromise.catch(() => (workerPromise = null))
  return workerPromise
}

/** Erkennt den Text eines (vorbereiteten) Bildes. */
export async function recognize(image: Blob, onProgress?: (p: number) => void): Promise<string> {
  const worker = await getWorker()
  progressCb = onProgress
  try {
    const { data } = await worker.recognize(image)
    return data.text
  } finally {
    progressCb = undefined
  }
}

async function draw(file: Blob, width: (w: number) => number, gray: boolean): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file)
  const w = Math.round(width(bmp.width))
  const h = Math.round((bmp.height * w) / bmp.width)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  if (gray) ctx.filter = 'grayscale(1)'
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bmp, 0, 0, w, h)
  bmp.close()
  return c
}

const toBlob = (c: HTMLCanvasElement, type: string, q?: number) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Bild konnte nicht gelesen werden'))), type, q))

/** Für die Erkennung: graustufig und auf ~2000 px Breite hochskaliert (verhindert verschluckte Kommas). */
export async function prepareForOcr(file: Blob): Promise<Blob> {
  return toBlob(await draw(file, (w) => Math.min(Math.max(w, 2000), w * 3), true), 'image/png')
}

/** Für die Ablage als Beleg: max. 1600 px breit, JPEG. */
export async function prepareReceipt(file: Blob): Promise<Blob> {
  return toBlob(await draw(file, (w) => Math.min(w, 1600), false), 'image/jpeg', 0.85)
}
