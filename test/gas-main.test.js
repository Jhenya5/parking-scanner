import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGas } from './helpers/load-gas.js';

const HEADER = ['Отметка времени', 'Номер квартиры', 'Номер подъезда', 'Номер Вашего телефона для шлагбаума', 'Статус проживания', 'Номер машины'];
const DATA = [
  HEADER,
  ['t', 10, 1, 79990000001, 'Я собственник', 'Е777КХ154'],
  ['t', 10, 1, 79990000002, 'Я собственник', ''],
  ['t', 987, 1, 79990000003, 'Я собственник', 'Т222ОР154'],
];

function setup({ requestsSheetExists = false, councilCode = 'secret-code-123' } = {}) {
  const appended = [];
  const requestsSheet = { appendRow: (row) => appended.push(row) };
  let created = null;
  const cache = new Map();
  const g = loadGas(['core.gs', 'main.gs'], {
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({
        getSheets: () => [{ getSheetId: () => 1029792478, getDataRange: () => ({ getValues: () => DATA }) }],
        getSheetByName: () => (requestsSheetExists ? requestsSheet : null),
        insertSheet: (name) => { created = name; return requestsSheet; },
      }),
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k === 'COUNCIL_CODE' ? councilCode : null) }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cache.get(k) ?? null, put: (k, v) => cache.set(k, String(v)) , remove: (k) => cache.delete(k) }) },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: (text) => ({ text, setMimeType() { return this; }, getContent() { return text; } }),
    },
  });
  const call = (body) => JSON.parse(g.doPost({ postData: { contents: typeof body === 'string' ? body : JSON.stringify(body) } }).getContent());
  return { call, appended, created: () => created, g };
}

test('correct apartment and phone returns the report of that apartment', () => {
  const { call } = setup();
  const res = call({ action: 'check', apartment: '10', phone: '+7 999 000-00-02' });
  assert.equal(res.ok, true);
  assert.equal(res.report.apartment, '10');
  assert.equal(res.report.phones.length, 2);
  assert.equal(JSON.stringify(res).includes('987'), false);
});

test('wrong phone and unknown apartment give the same answer', () => {
  const { call } = setup();
  const wrongPhone = call({ action: 'check', apartment: '10', phone: '79990000009' });
  const unknown = call({ action: 'check', apartment: '555', phone: '79990000001' });
  assert.deepEqual(wrongPhone, { ok: false, error: 'NOT_VERIFIED' });
  assert.deepEqual(unknown, wrongPhone);
});

test('after 5 failed attempts the apartment is locked, even for the right phone', () => {
  const { call } = setup();
  for (let i = 0; i < 5; i++) call({ action: 'check', apartment: '10', phone: `7999111000${i}` });
  assert.deepEqual(call({ action: 'check', apartment: '10', phone: '79990000001' }), { ok: false, error: 'TOO_MANY_ATTEMPTS' });
});

test('a success resets the failure counter', () => {
  const { call } = setup();
  for (let i = 0; i < 4; i++) call({ action: 'check', apartment: '10', phone: `7999111000${i}` });
  assert.equal(call({ action: 'check', apartment: '10', phone: '79990000001' }).ok, true);
  call({ action: 'check', apartment: '10', phone: '79991110009' });
  assert.equal(call({ action: 'check', apartment: '10', phone: '79990000001' }).ok, true);
});

test('malformed requests are rejected', () => {
  const { call } = setup();
  assert.deepEqual(call('not json'), { ok: false, error: 'BAD_REQUEST' });
  assert.deepEqual(call({ action: 'check', apartment: '', phone: '79990000001' }), { ok: false, error: 'BAD_REQUEST' });
  assert.deepEqual(call({ action: 'delete-everything', apartment: '10', phone: '79990000001' }), { ok: false, error: 'BAD_REQUEST' });
});

test('a correction request is saved to the "Заявки" sheet, which is created when missing', () => {
  const { call, appended, created } = setup();
  const res = call({ action: 'report', apartment: '10', phone: '79990000001', message: 'Машину продал', contact: 'Иван' });
  assert.deepEqual(res, { ok: true, saved: true });
  assert.equal(created(), 'Заявки');
  const last = appended.at(-1);
  assert.equal(last[1], '10');
  assert.equal(last[2], '79990000001');
  assert.equal(last[3], 'Машину продал');
  assert.equal(last[4], 'Иван');
  assert.equal(last[5], 'Новая');
});

test('a correction request needs a verified resident and a reasonable message', () => {
  const { call, appended } = setup({ requestsSheetExists: true });
  assert.equal(call({ action: 'report', apartment: '10', phone: '79990000009', message: 'x' }).error, 'NOT_VERIFIED');
  assert.equal(call({ action: 'report', apartment: '10', phone: '79990000001', message: '   ' }).error, 'BAD_REQUEST');
  assert.equal(call({ action: 'report', apartment: '10', phone: '79990000001', message: 'я'.repeat(501) }).error, 'BAD_REQUEST');
  assert.equal(appended.length, 0);
});

test('doGet reveals nothing about the data', () => {
  const { g } = setup();
  const body = g.doGet().getContent();
  assert.equal(body.includes('79990000001'), false);
  assert.equal(JSON.parse(body).ok, true);
});

test('council access with the right code returns the working columns of every apartment', () => {
  const { call } = setup();
  const res = call({ action: 'council', code: 'secret-code-123' });
  assert.equal(res.ok, true);
  assert.equal(res.records.length, 3);
  assert.equal(res.records.some((r) => r['Номер квартиры'] === '987'), true);
  assert.equal(Object.keys(res.records[0]).includes('Отметка времени'), false);
});

test('council access is refused for a wrong or empty code, and when no code is configured', () => {
  const { call } = setup();
  assert.deepEqual(call({ action: 'council', code: 'wrong' }), { ok: false, error: 'NOT_VERIFIED' });
  assert.deepEqual(call({ action: 'council', code: '' }), { ok: false, error: 'NOT_VERIFIED' });
  assert.deepEqual(call({ action: 'council' }), { ok: false, error: 'NOT_VERIFIED' });
  const none = setup({ councilCode: null });
  assert.deepEqual(none.call({ action: 'council', code: 'anything' }), { ok: false, error: 'NOT_CONFIGURED' });
  assert.deepEqual(none.call({ action: 'council', code: '' }), { ok: false, error: 'NOT_CONFIGURED' });
});

test('a too short configured code is treated as not configured (brute force protection)', () => {
  const { call } = setup({ councilCode: '1234' });
  assert.deepEqual(call({ action: 'council', code: '1234' }), { ok: false, error: 'NOT_CONFIGURED' });
});

test('4 digits are enough for a check and for a correction request', () => {
  const { call, appended } = setup({ requestsSheetExists: true });
  assert.equal(call({ action: 'check', apartment: '10', phone: '0002' }).ok, true);
  assert.deepEqual(call({ action: 'report', apartment: '10', phone: '0001', message: 'Удалить телефон' }), { ok: true, saved: true });
  assert.equal(appended.at(-1)[2], '79990000001');
});

test('guessing 4 digits is slowed down: 5 failures lock the apartment for 6 hours', () => {
  const { g } = setup();
  assert.equal(g.MAX_FAILURES, 5);
  assert.equal(g.LOCK_SECONDS, 21600);
});
