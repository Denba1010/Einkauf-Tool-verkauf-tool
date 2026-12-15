// Kopiert Tesseract-Worker, -Kern und Sprachdaten nach public/ocr, damit die
// Texterkennung ohne externe Server (und offline) funktioniert.
import { cpSync, mkdirSync } from 'node:fs'

const out = 'public/ocr'
mkdirSync(out, { recursive: true })
cpSync('node_modules/tesseract.js/dist/worker.min.js', `${out}/worker.min.js`)
for (const f of ['tesseract-core-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js', 'tesseract-core-relaxedsimd-lstm.wasm.js']) {
  cpSync(`node_modules/tesseract.js-core/${f}`, `${out}/${f}`)
}
for (const l of ['deu', 'eng']) {
  cpSync(`node_modules/@tesseract.js-data/${l}/4.0.0_best_int/${l}.traineddata.gz`, `${out}/${l}.traineddata.gz`)
}
console.log('OCR-Dateien kopiert nach', out)
