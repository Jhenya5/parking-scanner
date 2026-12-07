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
// Russian plate shapes: car (А123ВС54) and motorcycle (1234АВ54); `letters` = positions holding a letter.
const MOTO = new RegExp(`[0-9]{4}[${L}]{2}[0-9]{2,3}`);
const SHAPES = [
  { re: FULL, letters: new Set([0, 4, 5]) },
  { re: MOTO, letters: new Set([4, 5]) },
];

function fixWindow(w, letters) {
  return [...w]
    .map((ch, i) => (letters.has(i) ? DIGIT_TO_LETTER[ch] ?? ch : LETTER_TO_DIGIT[ch] ?? ch))
    .join('');
}

function findFixed(line, { re, letters }, length) {
  for (let i = 0; i + length <= line.length; i++) {
    const fixed = fixWindow(line.slice(i, i + length), letters);
    if (new RegExp(`^${re.source}$`).test(fixed)) return fixed;
  }
  return null;
}

// Non-russian plates (kazakh, kyrgyz, ...): any 7-10 char token with enough digits and letters.
function looksLikeAnyPlate(s) {
  const digits = (s.match(/[0-9]/g) ?? []).length;
  return s.length >= 7 && s.length <= 10 && digits >= 3 && s.length - digits >= 2;
}

// 2 digits, 2 letters, 3 digits; "АМ" is the country code printed next to the flag.
// On two-row plates the code sits left of the bottom row, so it (or part of it) can land mid-number.
const ARMENIAN = /^(?:АМ)?([0-9]{2}[A-ZА-Я]{2})(?:АМ|А|М)?([0-9]{3})$/;

export function extractPlate(ocrText) {
  // The "RUS" caption between the rows of a two-row plate must not split the plate.
  const lines = String(ocrText ?? '')
    .split(/\r?\n/)
    .map((l) => normalizePlate(l).replaceAll('RUS', ''))
    .filter(Boolean);
  // A two-row plate is read as two lines; try them joined as well.
  const raw = lines.length > 1 ? [...lines, lines.join('')] : lines;
  // Letters that never occur on a Russian plate (rim/border artifacts) are dropped in a second pass.
  const notRussian = new RegExp(`[^0-9${L}]`, 'g');
  const cleaned = raw.map((s) => s.replace(notRussian, '')).filter((s) => !raw.includes(s));
  const sources = [...raw, ...cleaned];
  const direct = (re, from = sources) => from.map((s) => s.match(re)?.[0]).find(Boolean);
  const fixed = (shape) => sources.map((s) => findFixed(s, shape, 9) ?? findFixed(s, shape, 8)).find(Boolean);
  // Armenian plates (34 AB 567) are matched as a whole line, before any russian "fixes" can distort them.
  const armenian = raw.map((s) => s.match(ARMENIAN)).filter(Boolean).map((m) => m[1] + m[2])[0];
  // Cars are far more common than motorcycles, so car shapes (and their OCR fixes) go first.
  const found =
    direct(FULL) ?? direct(BODY, raw) ?? armenian ?? fixed(SHAPES[0]) ?? direct(MOTO) ?? fixed(SHAPES[1]) ??
    raw.map((s) => findFixed(s, { re: BODY, letters: SHAPES[0].letters }, 6)).find(Boolean);
  if (found) return found;
  return raw.find(looksLikeAnyPlate) ?? null;
}
