import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderReport, formatPhone, describeFinding } from '../resident/render.js';

const base = { apartment: '10', entrances: ['1'], rows: 3, phones: [], cars: [], findings: [] };

test('formatPhone shows a readable russian number', () => {
  assert.equal(formatPhone('79990000001'), '+7 (999) 000-00-01');
});

test('a report without findings says everything is in order', () => {
  const html = renderReport({ ...base, phones: [{ phone: '79990000001', count: 1, otherApartment: false }], cars: [{ plate: 'Е777КХ154', count: 1, otherApartment: false, nonStandard: false }] });
  assert.match(html, /Замечаний нет/);
  assert.match(html, /Квартира 10/);
  assert.match(html, /\+7 \(999\) 000-00-01/);
  assert.match(html, /Е777КХ154/);
});

test('every finding code has a human description with its values', () => {
  const cases = [
    [{ code: 'DUPLICATE_PHONE', phone: '79990000001', times: 3 }, /\+7 \(999\) 000-00-01.*3/],
    [{ code: 'PHONE_IN_OTHER_APARTMENT', phone: '79990000001' }, /другой квартире/],
    [{ code: 'DUPLICATE_CAR', plate: 'Е777КХ154', times: 2 }, /Е777КХ154.*2/],
    [{ code: 'SIMILAR_CARS', plates: ['Е777КХ154', 'Е777КХ54'] }, /Е777КХ154.*Е777КХ54/],
    [{ code: 'CAR_IN_OTHER_APARTMENT', plate: 'Е777КХ154' }, /другой квартире/],
    [{ code: 'MIXED_ENTRANCE', entrances: ['1', '2'] }, /1.*2/],
    [{ code: 'NON_STANDARD_PLATE', plate: 'АВ' }, /АВ.*формат/],
    [{ code: 'MANY_PHONES', count: 6 }, /6/],
    [{ code: 'MANY_CARS', count: 4 }, /4/],
  ];
  for (const [finding, re] of cases) assert.match(describeFinding(finding), re, finding.code);
});

test('findings are listed and the "no findings" message is absent', () => {
  const html = renderReport({ ...base, findings: [{ code: 'MANY_CARS', count: 4 }, { code: 'MANY_PHONES', count: 5 }] });
  assert.doesNotMatch(html, /Замечаний нет/);
  assert.match(html, /Замечаний: 2/);
});

test('flags on phones and cars are shown', () => {
  const html = renderReport({
    ...base,
    phones: [{ phone: '79990000001', count: 2, otherApartment: true }],
    cars: [{ plate: 'Е777КХ154', count: 1, otherApartment: true, nonStandard: false }],
  });
  assert.match(html, /записан 2 раза/);
  assert.equal(html.match(/есть и в другой квартире/g).length, 2);
});

test('values are escaped', () => {
  const html = renderReport({ ...base, cars: [{ plate: '<img src=x>', count: 1, otherApartment: false, nonStandard: true }] });
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /&lt;img/);
});
