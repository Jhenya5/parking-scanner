import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findProblems } from '../src/problems.js';
import { renderProblems } from '../src/render.js';

const e = (plate, apartments, phones = ['79990000001']) => ({
  plate,
  phones,
  units: apartments.map((a) => ({ apartment: a, entrance: '1', status: 'Я собственник' })),
});

test('car registered in several apartments', () => {
  const p = findProblems([e('А111АА54', ['1', '2']), e('В222ВВ54', ['3', '3'])]);
  assert.deepEqual(p.multiApartment.map((x) => x.plate), ['А111АА54']);
});

test('car without apartment, but not one that has it in another row', () => {
  const p = findProblems([e('А111АА54', ['']), e('В222ВВ54', ['', '3'])]);
  assert.deepEqual(p.noApartment.map((x) => x.plate), ['А111АА54']);
});

test('non-standard format; car and motorcycle formats are fine', () => {
  const p = findProblems([e('ХХХ', ['1']), e('1234АВ54', ['2']), e('А111АА154', ['3'])]);
  assert.deepEqual(p.badFormat.map((x) => x.plate), ['ХХХ']);
});

test('similar plates in one apartment (likely typo)', () => {
  const p = findProblems([e('А111АА54', ['7']), e('А111АА154', ['7']), e('К999КК54', ['7']), e('А111АВ54', ['8'])]);
  assert.equal(p.similar.length, 1);
  assert.equal(p.similar[0].apartment, '7');
  assert.deepEqual(p.similar[0].cars.map((c) => c.plate).sort(), ['А111АА154', 'А111АА54']);
});

test('apartments with 3 or more cars, biggest first', () => {
  const cars = (apartment, n, letter) => Array.from({ length: n }, (_, i) => e(`${letter}${i}${i}${i}КК54`, [apartment]));
  const p = findProblems([...cars('5', 3, 'А'), ...cars('9', 4, 'В'), ...cars('2', 2, 'Е')]);
  assert.deepEqual(p.manyCars.map((x) => [x.apartment, x.cars.length]), [['9', 4], ['5', 3]]);
});

test('renderProblems shows full phones as call links, counts and escapes', () => {
  const html = renderProblems(findProblems([e('<b>', ['1', '2'], ['79991234567'])]));
  assert.match(html, /href="tel:\+79991234567"/);
  assert.match(html, />\+79991234567</);
  assert.match(html, /кв\. 1, 2/);
  assert.match(html, /нескольких квартирах \(1\)/);
  assert.match(html, /<b>&lt;b&gt;<\/b>/);
  assert.doesNotMatch(html, /<b><b>/);
});

const flat = (apartment, n) => ({ apartment, entrances: ['1'], phones: Array.from({ length: n }, (_, i) => `7999000000${i}`) });

test('apartments with 5 or more phones, biggest first, including those without cars', () => {
  const p = findProblems([e('А111АА54', ['3'])], [flat('2', 4), flat('3', 5), flat('9', 7)]);
  assert.deepEqual(p.manyPhones.map((x) => [x.apartment, x.phones.length]), [['9', 7], ['3', 5]]);
  assert.deepEqual(p.manyPhones[0].cars, []);
  assert.deepEqual(p.manyPhones[1].cars.map((c) => c.plate), ['А111АА54']);
});

test('renderProblems lists every phone of a crowded apartment with its cars', () => {
  const html = renderProblems(findProblems([e('А111АА54', ['3'])], [flat('3', 5)]));
  assert.match(html, /5 и более телефонами \(1\)/);
  assert.equal(html.match(/href="tel:\+7999000000[0-4]"/g).length, 5);
  assert.match(html, /А111АА54/);
});

test('each apartment is a separate card', () => {
  const html = renderProblems(findProblems([e('А111АА54', ['7']), e('А111АА154', ['7']), e('К222КК54', ['8']), e('К222КК154', ['8'])]));
  assert.equal(html.match(/<div class="group">/g).length, 2);
});
