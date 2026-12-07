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
