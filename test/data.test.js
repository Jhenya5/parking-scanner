import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCsv, buildEntries, buildApartments, phoneToTel } from '../src/data.js';

const rows = parseCsv(readFileSync(new URL('./fixtures/sample.csv', import.meta.url), 'utf8'));
const entries = buildEntries(rows);
const byPlate = (p) => entries.find((e) => e.plate === p);

test('parseCsv reads headers and quoted commas', () => {
  assert.equal(rows.length, 8);
  assert.equal(rows[7]['Ф.И.О.'], 'Иванов, Иван');
  assert.equal(rows[0]['Номер машины'], 'Е777КХ154');
});

test('buildEntries groups by normalized plate and dedupes', () => {
  const e = byPlate('Е777КХ154');
  assert.deepEqual(e.phones, ['79990000001', '79990000002']);
  assert.equal(e.units.length, 2);
  assert.deepEqual(e.units[0], { apartment: '10', entrance: '1', status: 'Я собственник' });
});

test('buildEntries skips rows with empty plate', () => {
  assert.equal(entries.some((e) => e.plate === ''), false);
  assert.equal(entries.length, 5);
});

test('phones: 8-prefix becomes 7, punctuation stripped, empty dropped', () => {
  assert.deepEqual(byPlate('Т222ОР154').phones, ['79990000003']);
  assert.deepEqual(byPlate('Х333МН154').phones, []);
  assert.deepEqual(byPlate('ХХХ').phones, ['79990000005']);
});

test('invalid plate format kept as-is, normalized', () => {
  assert.ok(byPlate('ХХХ'));
});

test('phoneToTel builds tel link', () => {
  assert.equal(phoneToTel('79990000001'), 'tel:+79990000001');
});

test('buildApartments collects unique phones per apartment, also from rows without a car', () => {
  const list = buildApartments(rows);
  const ten = list.find((a) => a.apartment === '10');
  assert.deepEqual(ten.phones, ['79990000001', '79990000002']);
  assert.deepEqual(ten.entrances, ['1']);
  assert.deepEqual(list.find((a) => a.apartment === '41').phones, ['79990000004']);
});
