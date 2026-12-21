#!/usr/bin/env node
/* Copies the OCR engine (Tesseract worker + WebAssembly core + English model) and the PDF worker into public/ocr,
   so document reading works offline and never calls a CDN. Run by `npm run dev` / `npm run build`. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NM = path.join(ROOT, 'node_modules'), OUT = path.join(ROOT, 'public', 'ocr');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const files = [
  ['tesseract.js/dist/worker.min.js', 'worker.min.js'],
  ['tesseract.js-core/tesseract-core-lstm.wasm.js', 'tesseract-core-lstm.wasm.js'],
  ['tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js'],
  ['tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js', 'tesseract-core-relaxedsimd-lstm.wasm.js'],
  ['@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'eng.traineddata.gz'],
  ['pdfjs-dist/build/pdf.worker.min.mjs', 'pdf.worker.min.mjs'],
];
let n = 0;
for (const [from, to] of files) {
  const src = path.join(NM, from);
  if (!fs.existsSync(src)) { if (/relaxedsimd/.test(from)) continue; console.error(`copy-ocr: missing ${from} — run npm install`); process.exit(1); }
  fs.copyFileSync(src, path.join(OUT, to)); n++;
}
console.log(`copy-ocr: ${n} files → public/ocr`);
