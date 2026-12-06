import Tesseract from '../vendor/tesseract.esm.min.js';

const base = new URL('../vendor/', import.meta.url).href;
let workerPromise = null;

function getWorker() {
  if (!workerPromise) {
    workerPromise = (async () => {
      const w = await Tesseract.createWorker('eng', 1, {
        workerPath: base + 'worker.min.js',
        corePath: base,
        langPath: base,
        gzip: true,
      });
      await w.setParameters({
        tessedit_char_whitelist: 'ABEKMHOPCTYX0123456789',
        tessedit_pageseg_mode: '7',
      });
      return w;
    })();
    workerPromise.catch(() => { workerPromise = null; });
  }
  return workerPromise;
}

export async function recognize(canvas) {
  const w = await getWorker();
  const { data } = await w.recognize(canvas);
  return data.text;
}

export function preload() {
  getWorker().catch(() => {});
}
