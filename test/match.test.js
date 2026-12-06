import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lookup } from '../src/match.js';

const e = (plate) => ({ plate, units: [], phones: [] });
const db = [e('Е777КХ154'), e('Е777КХ54'), e('Т222ОР154'), e('В444АС22')];

test('exact full plate gives exact', () => {
  const r = lookup(db, 'Т222ОР154');
  assert.equal(r.kind, 'exact');
  assert.equal(r.entry.plate, 'Т222ОР154');
});

test('exact match never returns candidates', () => {
  assert.equal(lookup(db, 'Е777КХ154').kind, 'exact');
});

test('region differs only: other region is a candidate, not exact', () => {
  const r = lookup([e('Е777КХ54')], 'Е777КХ154');
  assert.equal(r.kind, 'candidates');
  assert.equal(r.candidates[0].plate, 'Е777КХ54');
});

test('one wrong digit: nearest candidate first', () => {
  const r = lookup(db, 'Т223ОР154');
  assert.equal(r.kind, 'candidates');
  assert.equal(r.candidates[0].plate, 'Т222ОР154');
});

test('distance 3 or more gives none', () => {
  assert.equal(lookup(db, 'Р111СС777').kind, 'none');
});

test('body only returns all plates with that body', () => {
  const r = lookup(db, 'Е777КХ');
  assert.equal(r.kind, 'candidates');
  assert.deepEqual(r.candidates.map((c) => c.plate).sort(), ['Е777КХ154', 'Е777КХ54']);
});

test('at most 3 candidates sorted by distance', () => {
  const many = [e('А111АА11'), e('А111АА12'), e('А111АА13'), e('А111АА14'), e('А111АА15')];
  const r = lookup(many, 'А111АА10');
  assert.equal(r.candidates.length, 3);
});

test('empty database gives none', () => {
  assert.equal(lookup([], 'Е777КХ154').kind, 'none');
});
