import { plateBody } from './plate.js';

const MAX_DISTANCE = 2;
const MAX_CANDIDATES = 3;

export function editDistance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

export function lookup(entries, plate) {
  const exact = entries.find((e) => e.plate === plate);
  if (exact) return { kind: 'exact', entry: exact };

  const bodyOnly = plate.length <= 6;
  const body = plateBody(plate);
  const scored = [];
  for (const e of entries) {
    const sameBody = plateBody(e.plate) === body;
    const d = editDistance(e.plate, plate);
    if (bodyOnly ? sameBody : sameBody || d <= MAX_DISTANCE) {
      scored.push({ e, d: bodyOnly ? 0 : d });
    }
  }
  scored.sort((x, y) => x.d - y.d);
  if (scored.length === 0) return { kind: 'none' };
  return { kind: 'candidates', candidates: scored.slice(0, MAX_CANDIDATES).map((s) => s.e) };
}
