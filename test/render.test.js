import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderScreen } from '../src/render.js';

const entry = {
  plate: 'Е777КХ154',
  units: [
    { apartment: '10', entrance: '1', status: 'Я собственник' },
    { apartment: '12', entrance: '1', status: 'Я член семьи собственника' },
  ],
  phones: ['79990000001', '79990000002'],
};

test('green lists every unit and a call link per phone', () => {
  const html = renderScreen({ type: 'green', entry });
  assert.match(html, /Зарегистрирован/);
  assert.match(html, /кв\. 10/);
  assert.match(html, /кв\. 12/);
  assert.match(html, /href="tel:\+79990000001"/);
  assert.match(html, /href="tel:\+79990000002"/);
});

test('green without phones has no call link', () => {
  const html = renderScreen({ type: 'green', entry: { ...entry, phones: [] } });
  assert.doesNotMatch(html, /tel:/);
});

test('confirm shows both plates and confirm/reject buttons', () => {
  const html = renderScreen({ type: 'confirm', recognized: 'Е777КХ154', candidate: { ...entry, plate: 'Е777КХ54' }, index: 0, total: 2 });
  assert.match(html, /Е777КХ154/);
  assert.match(html, /Е777КХ54/);
  assert.match(html, /data-action="confirm"/);
  assert.match(html, /data-action="reject"/);
  assert.match(html, /1 из 2/);
});

test('red shows recognized plate', () => {
  const html = renderScreen({ type: 'red', recognized: 'Р111СС777' });
  assert.match(html, /Нет в таблице/);
  assert.match(html, /Р111СС777/);
});

test('table values are escaped', () => {
  const html = renderScreen({ type: 'green', entry: { ...entry, units: [{ apartment: '<b>1</b>', entrance: '1', status: 'x' }] } });
  assert.doesNotMatch(html, /<b>1<\/b>/);
  assert.match(html, /&lt;b&gt;/);
});
