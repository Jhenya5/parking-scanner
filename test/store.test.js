import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEntries } from '../src/store.js';

const CSV = 'Номер квартиры,Номер подъезда,Номер Вашего телефона для шлагбаума,Статус проживания,Номер машины\n10,1,79990000001,Я собственник,Е777КХ154\n';
const memStorage = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
};
const okFetch = (body) => async () => ({ ok: true, text: async () => body });
const failFetch = async () => { throw new Error('offline'); };

test('success returns entries, writes cache, fromCache=false', async () => {
  const storage = memStorage();
  const r = await loadEntries({ url: 'u', fetchFn: okFetch(CSV), storage, now: () => 1000 });
  assert.equal(r.entries[0].plate, 'Е777КХ154');
  assert.equal(r.fromCache, false);
  assert.equal(r.updatedAt, 1000);
  assert.ok(storage.getItem('parking.cache'));
});

test('network failure with cache returns cached entries', async () => {
  const storage = memStorage();
  await loadEntries({ url: 'u', fetchFn: okFetch(CSV), storage, now: () => 1000 });
  const r = await loadEntries({ url: 'u', fetchFn: failFetch, storage, now: () => 2000 });
  assert.equal(r.fromCache, true);
  assert.equal(r.updatedAt, 1000);
  assert.equal(r.entries.length, 1);
});

test('network failure without cache rejects with NO_DATA', async () => {
  await assert.rejects(
    loadEntries({ url: 'u', fetchFn: failFetch, storage: memStorage(), now: () => 1 }),
    /NO_DATA/,
  );
});

test('HTML response is an error and does not overwrite cache', async () => {
  const storage = memStorage();
  await loadEntries({ url: 'u', fetchFn: okFetch(CSV), storage, now: () => 1000 });
  const r = await loadEntries({ url: 'u', fetchFn: okFetch('<!DOCTYPE html><html>login</html>'), storage, now: () => 3000 });
  assert.equal(r.fromCache, true);
  assert.equal(r.updatedAt, 1000);
});

test('apartments are returned and kept in the cache', async () => {
  const storage = memStorage();
  const a = await loadEntries({ url: 'u', fetchFn: okFetch(CSV), storage, now: () => 1 });
  const b = await loadEntries({ url: 'u', fetchFn: failFetch, storage, now: () => 2 });
  assert.equal(a.apartments[0].apartment, '10');
  assert.deepEqual(b.apartments, a.apartments);
});

// --- council data from the Apps Script service ---
import { loadFromService } from '../src/store.js';

const RECORDS = [
  { 'Номер квартиры': '10', 'Номер подъезда': '1', 'Номер Вашего телефона для шлагбаума': '79990000001', 'Статус проживания': 'Я собственник', 'Номер машины': 'Е777КХ154' },
  { 'Номер квартиры': '11', 'Номер подъезда': '1', 'Номер Вашего телефона для шлагбаума': '79990000002', 'Статус проживания': 'Я собственник', 'Номер машины': '' },
];
const serviceFetch = (answer) => async () => ({ ok: true, text: async () => JSON.stringify(answer) });

test('service data: entries, apartments, cache, and the code is sent in the request', async () => {
  const storage = memStorage();
  let body;
  const fetchFn = async (url, opts) => { body = JSON.parse(opts.body); return { ok: true, text: async () => JSON.stringify({ ok: true, records: RECORDS }) }; };
  const r = await loadFromService({ endpoint: 'https://x/exec', code: 'code-12345', fetchFn, storage, now: () => 5 });
  assert.deepEqual(body, { action: 'council', code: 'code-12345' });
  assert.equal(r.entries[0].plate, 'Е777КХ154');
  assert.equal(r.apartments.length, 2);
  assert.equal(r.fromCache, false);
  assert.ok(storage.getItem('parking.cache'));
});

test('service data: network failure falls back to the cache, no cache means NO_DATA', async () => {
  const storage = memStorage();
  await loadFromService({ endpoint: 'e', code: 'c', fetchFn: serviceFetch({ ok: true, records: RECORDS }), storage, now: () => 5 });
  const r = await loadFromService({ endpoint: 'e', code: 'c', fetchFn: failFetch, storage, now: () => 9 });
  assert.equal(r.fromCache, true);
  assert.equal(r.updatedAt, 5);
  await assert.rejects(loadFromService({ endpoint: 'e', code: 'c', fetchFn: failFetch, storage: memStorage(), now: () => 1 }), /NO_DATA/);
});

test('service data: a wrong code is reported, never hidden behind the cache', async () => {
  const storage = memStorage();
  await loadFromService({ endpoint: 'e', code: 'c', fetchFn: serviceFetch({ ok: true, records: RECORDS }), storage, now: () => 5 });
  await assert.rejects(loadFromService({ endpoint: 'e', code: 'bad', fetchFn: serviceFetch({ ok: false, error: 'NOT_VERIFIED' }), storage, now: () => 6 }), /BAD_CODE/);
  await assert.rejects(loadFromService({ endpoint: 'e', code: 'c', fetchFn: serviceFetch({ ok: false, error: 'NOT_CONFIGURED' }), storage, now: () => 6 }), /NOT_CONFIGURED/);
});
