import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGas } from './helpers/load-gas.js';
import { normalizePlate as srcNormalizePlate } from '../src/plate.js';
import { editDistance as srcEditDistance } from '../src/match.js';

const g = loadGas(['core.gs']);

const r = (apartment, entrance, phone, plate) => ({ apartment, entrance, phone, plate, status: 'Я собственник' });
const OTHER = '987';
const rows = [
  r('10', '1', '79990000001', 'Е777КХ154'),
  r('10', '1', '79990000001', 'Е777КХ154'),
  r('10', '1', '79990000002', 'Е777КХ54'),
  r('10', '1', '79990000003', ''),
  r('10', '2', '79990000004', 'Т222ОР154'),
  r('10', '1', '79990000005', 'АВ'),
  r(OTHER, '1', '79990000003', 'Т222ОР154'),
];
const codes = (report) => report.findings.map((f) => f.code);

test('normalizePhone: formats, 8-prefix, 10 digits, numbers, junk', () => {
  assert.equal(g.normalizePhone('+7 (999) 000-00-01'), '79990000001');
  assert.equal(g.normalizePhone('89990000001'), '79990000001');
  assert.equal(g.normalizePhone('9990000001'), '79990000001');
  assert.equal(g.normalizePhone(79990000001), '79990000001');
  assert.equal(g.normalizePhone('abc'), '');
  assert.equal(g.normalizePhone(''), '');
});

test('normalizePlate and editDistance behave like the app code', () => {
  for (const s of ['k541еу 154', 'A-123-BC-77', 'К541ЕУ154', '', 'ab 12', 'Е777КХ54']) {
    assert.equal(g.normalizePlate(s), srcNormalizePlate(s), s);
  }
  for (const [a, b] of [['А111АА54', 'А111АА154'], ['', 'АВ'], ['К', 'К'], ['Е777КХ154', 'Т222ОР154']]) {
    assert.equal(g.editDistance(a, b), srcEditDistance(a, b));
  }
});

test('rowsFromValues maps header names, stringifies numbers, skips empty rows', () => {
  const values = [
    ['Отметка времени', 'Номер квартиры', 'Номер подъезда', 'Номер Вашего телефона для шлагбаума', 'Статус проживания', 'Номер машины'],
    ['x', 12, 3, 79990000001, 'Я собственник', 'e777кх 154'],
    ['', '', '', '', '', ''],
  ];
  assert.deepEqual(JSON.parse(JSON.stringify(g.rowsFromValues(values))), [
    { apartment: '12', entrance: '3', phone: '79990000001', plate: 'Е777КХ154', status: 'Я собственник' },
  ]);
});

test('verifyResident: apartment plus one of its own phones', () => {
  assert.equal(g.verifyResident(rows, '10', '+7 999 000-00-02'), true);
  assert.equal(g.verifyResident(rows, '010', '89990000002'), true);
});

test('verifyResident rejects a phone of another apartment, unknown apartment, empty input', () => {
  assert.equal(g.verifyResident(rows, '10', '79990000009'), false);
  assert.equal(g.verifyResident(rows, '555', '79990000001'), false);
  assert.equal(g.verifyResident(rows, '10', ''), false);
  assert.equal(g.verifyResident(rows, '', '79990000001'), false);
});

test('buildReport: phones with counts and flags', () => {
  const rep = g.buildReport(rows, '10');
  const byPhone = Object.fromEntries(rep.phones.map((p) => [p.phone, p]));
  assert.equal(rep.phones.length, 5);
  assert.equal(byPhone['79990000001'].count, 2);
  assert.equal(byPhone['79990000003'].otherApartment, true);
  assert.equal(byPhone['79990000002'].otherApartment, false);
});

test('buildReport: cars with counts and flags', () => {
  const rep = g.buildReport(rows, '10');
  const byPlate = Object.fromEntries(rep.cars.map((c) => [c.plate, c]));
  assert.equal(rep.cars.length, 4);
  assert.equal(byPlate['Е777КХ154'].count, 2);
  assert.equal(byPlate['Т222ОР154'].otherApartment, true);
  assert.equal(byPlate['АВ'].nonStandard, true);
});

test('buildReport: findings', () => {
  const rep = g.buildReport(rows, '10');
  for (const code of ['DUPLICATE_PHONE', 'PHONE_IN_OTHER_APARTMENT', 'DUPLICATE_CAR', 'SIMILAR_CARS', 'CAR_IN_OTHER_APARTMENT', 'MIXED_ENTRANCE', 'NON_STANDARD_PLATE', 'MANY_PHONES', 'MANY_CARS']) {
    assert.ok(codes(rep).includes(code), code);
  }
  const similar = rep.findings.find((f) => f.code === 'SIMILAR_CARS');
  assert.deepEqual([...similar.plates].sort(), ['Е777КХ154', 'Е777КХ54']);
});

test('buildReport never reveals other apartments', () => {
  assert.equal(JSON.stringify(g.buildReport(rows, '10')).includes(OTHER), false);
});

test('buildReport for a clean apartment has no findings', () => {
  const clean = [r('20', '1', '79990000011', 'В444АС22'), r('20', '1', '79990000012', '')];
  const rep = g.buildReport(clean, '20');
  assert.deepEqual(JSON.parse(JSON.stringify(rep.findings)), []);
  assert.equal(rep.rows, 2);
});

test('recordsFromValues returns only the five working columns with original header names', () => {
  const values = [
    ['Отметка времени', 'Ф.И.О.', 'Номер квартиры', 'Номер подъезда', 'Номер Вашего телефона для шлагбаума', 'Статус проживания', 'Номер машины', 'Номер лицевого счета'],
    ['t', 'Иванов Иван', 12, 3, 79990000001, 'Я собственник', 'К777КХ154', 123456],
    ['', '', '', '', '', '', '', ''],
  ];
  const records = JSON.parse(JSON.stringify(g.recordsFromValues(values)));
  assert.deepEqual(records, [{
    'Номер квартиры': '12',
    'Номер подъезда': '3',
    'Номер Вашего телефона для шлагбаума': '79990000001',
    'Статус проживания': 'Я собственник',
    'Номер машины': 'К777КХ154',
  }]);
});

test('verifyResident accepts the last 4 digits of any phone of the apartment', () => {
  assert.equal(g.verifyResident(rows, '10', '0002'), true);
  assert.equal(g.verifyResident(rows, '10', ' 00 05 '), true);
  assert.equal(g.verifyResident(rows, '010', '0001'), true);
});

test('verifyResident with 4 digits rejects other apartments, wrong digits and wrong lengths', () => {
  assert.equal(g.verifyResident(rows, '10', '9999'), false);
  assert.equal(g.verifyResident(rows, '555', '0001'), false);
  assert.equal(g.verifyResident(rows, '10', '002'), false);
  assert.equal(g.verifyResident(rows, '10', '00002'), false);
  assert.equal(g.verifyResident(rows, '10', 'abcd'), false);
});
