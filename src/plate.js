const LATIN_TO_CYR = { A: 'А', B: 'В', E: 'Е', K: 'К', M: 'М', H: 'Н', O: 'О', P: 'Р', C: 'С', T: 'Т', Y: 'У', X: 'Х' };
const L = 'АВЕКМНОРСТУХ';
const FULL = new RegExp(`[${L}][0-9]{3}[${L}]{2}[0-9]{2,3}`);
const BODY = new RegExp(`[${L}][0-9]{3}[${L}]{2}`);

export function normalizePlate(raw) {
  return String(raw ?? '')
    .toUpperCase()
    .replace(/[^0-9A-ZА-ЯЁ]/g, '')
    .replace(/[A-Z]/g, (c) => LATIN_TO_CYR[c] ?? c);
}

export function isValidPlate(p) {
  return new RegExp(`^${FULL.source}$`).test(p);
}

export function plateBody(p) {
  return p.slice(0, 6);
}

// OCR confuses look-alike characters; fix them by the position they occupy.
const DIGIT_TO_LETTER = { 0: 'О', 8: 'В' };
const LETTER_TO_DIGIT = { О: '0', В: '8' };
const LETTER_POSITIONS = new Set([0, 4, 5]);

function fixWindow(w) {
  return [...w]
    .map((ch, i) => (LETTER_POSITIONS.has(i) ? DIGIT_TO_LETTER[ch] ?? ch : LETTER_TO_DIGIT[ch] ?? ch))
    .join('');
}

function findFixed(line, re, length) {
  for (let i = 0; i + length <= line.length; i++) {
    const fixed = fixWindow(line.slice(i, i + length));
    if (new RegExp(`^${re.source}$`).test(fixed)) return fixed;
  }
  return null;
}

export function extractPlate(ocrText) {
  const lines = String(ocrText ?? '').split(/\r?\n/).map(normalizePlate);
  for (const re of [FULL, BODY]) {
    for (const line of lines) {
      const m = line.match(re);
      if (m) return m[0];
    }
  }
  for (const line of lines) {
    const fixed = findFixed(line, FULL, 9) ?? findFixed(line, FULL, 8);
    if (fixed) return fixed;
  }
  for (const line of lines) {
    const fixed = findFixed(line, BODY, 6);
    if (fixed) return fixed;
  }
  return null;
}
