/*
 * Reads text from an uploaded document in the browser (Tesseract OCR, English).
 * Images are read directly; PDFs are rendered page by page (first 5 pages) and each page is read.
 * Everything is served from /ocr — no CDN, works offline. Loaded only when a document is first read.
 */
let workerP = null, onProg = null;

async function getWorker() {
  if (!workerP) {
    workerP = (async () => {
      const { createWorker } = await import('tesseract.js');
      return createWorker('eng', 1, {
        workerPath: '/ocr/worker.min.js', corePath: '/ocr', langPath: '/ocr', gzip: true, workerBlobURL: false,
        logger: m => { if (onProg && m.status) onProg(m.status, m.progress || 0); },
      });
    })().catch(e => { workerP = null; throw e; });
  }
  return workerP;
}

async function pdfPages(file, max = 5) {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/ocr/pdf.worker.min.mjs';
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const out = [];
  for (let i = 1; i <= Math.min(doc.numPages, max); i++) {
    const page = await doc.getPage(i), vp = page.getViewport({ scale: 2 });
    const cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height;
    await page.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
    /* a PDF with a text layer: use it as well — it is exact */
    const tc = await page.getTextContent().catch(() => null);
    out.push({ canvas: cv, text: tc ? tc.items.map(x => x.str + (x.hasEOL ? '\n' : ' ')).join('') : '' });
  }
  return { pages: out, total: doc.numPages };
}

/** returns { text, confidence (0-100), pages } ; progress(label, 0..1) */
export async function recognize(file, progress) {
  onProg = progress || null;
  try {
    progress?.('Starting the reader', 0);
    const w = await getWorker();
    if (file.type === 'application/pdf') {
      const { pages, total } = await pdfPages(file);
      let text = '', conf = 0, n = 0;
      for (const [i, p] of pages.entries()) {
        progress?.(`Reading page ${i + 1} of ${pages.length}`, i / pages.length);
        if (p.text.replace(/\s/g, '').length > 40) { text += p.text + '\n'; conf += 99; n++; continue; }   // digital PDF
        const r = await w.recognize(p.canvas);
        text += r.data.text + '\n'; conf += r.data.confidence; n++;
      }
      return { text, confidence: n ? Math.round(conf / n) : 0, pages: total };
    }
    const r = await w.recognize(file);
    return { text: r.data.text, confidence: Math.round(r.data.confidence), pages: 1 };
  } finally { onProg = null; }
}
