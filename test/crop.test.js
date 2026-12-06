import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cropRect } from '../src/image.js';

test('cropRect maps the frame to source pixels for a tall video shown with cover', () => {
  const r = cropRect(
    { width: 1000, height: 2000 },
    { left: 0, top: 0, width: 400, height: 250 },
    { left: 20, top: 80, width: 360, height: 78 },
  );
  assert.deepEqual(r, { sx: 50, sy: 887.5, sw: 900, sh: 195 });
});

test('cropRect accounts for the offset of the boxes on the page', () => {
  const r = cropRect(
    { width: 1600, height: 900 },
    { left: 10, top: 100, width: 400, height: 225 },
    { left: 50, top: 150, width: 200, height: 50 },
  );
  assert.deepEqual(r, { sx: 160, sy: 200, sw: 800, sh: 200 });
});

test('cropRect clamps to the video bounds', () => {
  const r = cropRect(
    { width: 1000, height: 1000 },
    { left: 0, top: 0, width: 100, height: 100 },
    { left: -20, top: 90, width: 200, height: 50 },
  );
  assert.equal(r.sx, 0);
  assert.equal(r.sx + r.sw, 1000);
  assert.equal(r.sy + r.sh, 1000);
});
