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

test('extractPlate joins a two-row plate', () => {
  assert.equal(extractPlate('C000\nXX54'), 'С000ХХ54');
});
test('extractPlate accepts a kazakh-style plate (3 digits, 3 letters, region)', () => {
  assert.equal(extractPlate('123 ABC 02'), '123АВС02');
});
test('extractPlate accepts a kyrgyz-style plate', () => {
  assert.equal(extractPlate('01KG123ABC'), '01КG123АВС');
});
test('russian format still wins over the generic fallback', () => {
  assert.equal(extractPlate('C888XH154'), 'С888ХН154');
});
test('short noise is not accepted by the generic fallback', () => {
  assert.equal(extractPlate('A1B2'), null);
});

test('two-row plate with RUS and flag between the rows', () => {
  assert.equal(extractPlate('C000\nRUS\nXX54'), 'С000ХХ54');
});
test('two-row plate with RUS after the rows', () => {
  assert.equal(extractPlate('C 000\nXX 54\nRUS'), 'С000ХХ54');
});
test('motorcycle plate: 4 digits, 2 letters, region', () => {
  assert.equal(extractPlate('1234 AB 54'), '1234АВ54');
});
test('motorcycle plate in two rows with RUS between', () => {
  assert.equal(extractPlate('1234\nRUS\nAB54'), '1234АВ54');
});
test('motorcycle plate: digit 8 read in a letter position', () => {
  assert.equal(extractPlate('1234A854'), '1234АВ54');
});

test('stray letter from the plate border is ignored (two rows)', () => {
  assert.equal(extractPlate('CJ000\nXX54'), 'С000ХХ54');
});
test('stray letters around a one-row plate are ignored', () => {
  assert.equal(extractPlate('I C888XH154 J'), 'С888ХН154');
});
test('a non-russian token with unusual letters is still returned as is', () => {
  assert.equal(extractPlate('123 DFG 02'), '123DFG02');
});

test('armenian plate: 2 digits, 2 letters, 3 digits', () => {
  assert.equal(extractPlate('34 AB 567'), '34АВ567');
});
test('armenian plate: the AM country code is not part of the number', () => {
  assert.equal(extractPlate('AM 34 AB 567'), '34АВ567');
  assert.equal(extractPlate('AM\n34 LS 567'), '34LS567');
});
test('armenian plate is not "fixed" into a russian one', () => {
  assert.equal(extractPlate('10 OB 080'), '10ОВ080');
});

test('two-row armenian plate: leftovers of AM before the bottom row are dropped', () => {
  assert.equal(extractPlate('36BN\nM808'), '36ВN808');
  assert.equal(extractPlate('36BN\nAM808'), '36ВN808');
  assert.equal(extractPlate('36BN\n808'), '36ВN808');
});
