import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toDataUrl } from '../src/sheeturl.js';

const CSV = 'https://docs.google.com/spreadsheets/d/FAKEID_123-abc/gviz/tq?tqx=out:csv&gid=711169444';

test('edit link with gid in query and hash becomes csv link', () => {
  assert.equal(
    toDataUrl('https://docs.google.com/spreadsheets/d/FAKEID_123-abc/edit?resourcekey=&gid=711169444#gid=711169444'),
    CSV,
  );
});

test('edit link with gid only in hash', () => {
  assert.equal(toDataUrl('https://docs.google.com/spreadsheets/d/FAKEID_123-abc/edit#gid=711169444'), CSV);
});

test('link without gid has no gid parameter', () => {
  assert.equal(
    toDataUrl('https://docs.google.com/spreadsheets/d/FAKEID_123-abc/edit'),
    'https://docs.google.com/spreadsheets/d/FAKEID_123-abc/gviz/tq?tqx=out:csv',
  );
});

test('already a csv link stays the same', () => {
  assert.equal(toDataUrl(CSV), CSV);
});

test('surrounding spaces are ignored', () => {
  assert.equal(toDataUrl('  ' + CSV + ' \n'), CSV);
});

test('non-sheet link is returned unchanged', () => {
  assert.equal(toDataUrl('https://example.com/data.csv'), 'https://example.com/data.csv');
});
