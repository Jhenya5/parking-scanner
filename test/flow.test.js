import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFlow } from '../src/flow.js';

const e = (plate) => ({ plate, units: [], phones: [] });

test('exact match gives green', () => {
  const f = createFlow([e('Е777КХ154')]);
  const s = f.submit('Е777КХ154');
  assert.equal(s.type, 'green');
  assert.equal(s.entry.plate, 'Е777КХ154');
});

test('fuzzy then confirm gives green with that candidate', () => {
  const f = createFlow([e('Е777КХ54')]);
  const s = f.submit('Е777КХ154');
  assert.equal(s.type, 'confirm');
  assert.equal(s.recognized, 'Е777КХ154');
  assert.equal(s.candidate.plate, 'Е777КХ54');
  assert.equal(f.confirm().type, 'green');
});

test('rejecting goes through candidates then red', () => {
  const f = createFlow([e('А111АА11'), e('А111АА12')]);
  const s1 = f.submit('А111АА10');
  assert.equal(s1.type, 'confirm');
  assert.equal(s1.index, 0);
  assert.equal(s1.total, 2);
  const s2 = f.reject();
  assert.equal(s2.type, 'confirm');
  assert.equal(s2.index, 1);
  assert.equal(f.reject().type, 'red');
});

test('no match gives red with recognized plate', () => {
  const f = createFlow([e('Е777КХ154')]);
  const s = f.submit('Р111СС777');
  assert.equal(s.type, 'red');
  assert.equal(s.recognized, 'Р111СС777');
});

test('confirm and reject outside confirm state do not throw', () => {
  const f = createFlow([e('Е777КХ154')]);
  f.submit('Е777КХ154');
  assert.equal(f.confirm().type, 'green');
  assert.equal(f.reject().type, 'green');
});
