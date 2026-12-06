import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizePlate, isValidPlate, plateBody, extractPlate } from '../src/plate.js';

test('normalizePlate maps latin homoglyphs, strips spaces, uppercases', () => {
  assert.equal(normalizePlate('e777кх 154'), 'Е777КХ154');
});
test('normalizePlate strips dashes', () => {
  assert.equal(normalizePlate('A-123-BC-77'), 'А123ВС77');
});
test('isValidPlate accepts full plates only', () => {
  assert.equal(isValidPlate('Е777КХ154'), true);
  assert.equal(isValidPlate('Е777КХ54'), true);
  assert.equal(isValidPlate('Д777КХ154'), false);
  assert.equal(isValidPlate('Е777КХ1'), false);
});
test('plateBody returns first six chars', () => {
  assert.equal(plateBody('Е777КХ154'), 'Е777КХ');
});
test('extractPlate finds a full plate in noisy multiline text', () => {
  assert.equal(extractPlate('мусор\nЕ777КХ154 RUS\n!!'), 'Е777КХ154');
});
test('extractPlate falls back to body without region', () => {
  assert.equal(extractPlate('Е777КХ'), 'Е777КХ');
});
test('extractPlate returns null for noise and empty', () => {
  assert.equal(extractPlate('abc\n12'), null);
  assert.equal(extractPlate(''), null);
});

test('extractPlate fixes digit 0 read in a letter position', () => {
  assert.equal(extractPlate('0444AC22'), 'О444АС22');
});
test('extractPlate fixes digit 8 read in a letter position', () => {
  assert.equal(extractPlate('8444AC22'), 'В444АС22');
});
test('extractPlate fixes letter O read in a digit position', () => {
  assert.equal(extractPlate('E7O7KX154'), 'Е707КХ154');
});
test('extractPlate still returns null for plain noise', () => {
  assert.equal(extractPlate('HELLO\n99'), null);
});
