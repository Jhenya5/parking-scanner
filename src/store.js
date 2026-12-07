import { parseCsv, buildEntries, buildApartments } from './data.js';

const CACHE_KEY = 'parking.cache';
const REQUIRED_HEADER = 'Номер машины';

function readCache(storage) {
  try {
    const raw = storage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function loadEntries({ url, fetchFn = fetch, storage, now = Date.now }) {
  try {
    const res = await fetchFn(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    const rows = parseCsv(text);
    if (rows.length === 0 || !(REQUIRED_HEADER in rows[0])) throw new Error('NOT_CSV');
    const entries = buildEntries(rows);
    const apartments = buildApartments(rows);
    const updatedAt = now();
    storage.setItem(CACHE_KEY, JSON.stringify({ entries, apartments, updatedAt }));
    return { entries, apartments, updatedAt, fromCache: false };
  } catch {
    const cached = readCache(storage);
    if (cached) return { entries: cached.entries, apartments: cached.apartments ?? [], updatedAt: cached.updatedAt, fromCache: true };
    throw new Error('NO_DATA');
  }
}
