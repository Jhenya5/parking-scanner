import { parseCsv, buildEntries, buildApartments } from './data.js';
import { callApi } from './api.js';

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

function fromCacheOrFail(storage) {
  const cached = readCache(storage);
  if (!cached) throw new Error('NO_DATA');
  return { entries: cached.entries, apartments: cached.apartments ?? [], updatedAt: cached.updatedAt, fromCache: true };
}

// Council data from the Apps Script service. The service checks the council code on the server,
// so the sheet itself does not have to be shared. A wrong code is reported, never hidden by the cache.
export async function loadFromService({ endpoint, code, fetchFn = fetch, storage, now = Date.now }) {
  const res = await callApi(endpoint, { action: 'council', code }, fetchFn);
  if (res.ok && Array.isArray(res.records)) {
    const entries = buildEntries(res.records);
    const apartments = buildApartments(res.records);
    const updatedAt = now();
    storage.setItem(CACHE_KEY, JSON.stringify({ entries, apartments, updatedAt }));
    return { entries, apartments, updatedAt, fromCache: false };
  }
  if (res.error === 'NOT_VERIFIED') throw new Error('BAD_CODE');
  if (res.error === 'NOT_CONFIGURED') throw new Error('NOT_CONFIGURED');
  return fromCacheOrFail(storage);
}
