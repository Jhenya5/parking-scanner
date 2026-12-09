import { test } from 'node:test';
import assert from 'node:assert/strict';
import { callApi, errorMessage } from '../src/api.js';

test('callApi sends a text/plain JSON POST (no CORS preflight) and returns the parsed answer', async () => {
  let seen;
  const fetchFn = async (url, opts) => { seen = { url, opts }; return { ok: true, text: async () => '{"ok":true,"report":{}}' }; };
  const res = await callApi('https://example.test/exec', { action: 'check', apartment: '10', phone: '1' }, fetchFn);
  assert.deepEqual(res, { ok: true, report: {} });
  assert.equal(seen.url, 'https://example.test/exec');
  assert.equal(seen.opts.method, 'POST');
  assert.match(seen.opts.headers['Content-Type'], /^text\/plain/);
  assert.deepEqual(JSON.parse(seen.opts.body), { action: 'check', apartment: '10', phone: '1' });
});

test('callApi turns network errors and non-JSON answers into NETWORK', async () => {
  assert.deepEqual(await callApi('u', {}, async () => { throw new Error('offline'); }), { ok: false, error: 'NETWORK' });
  assert.deepEqual(await callApi('u', {}, async () => ({ ok: true, text: async () => '<html>login</html>' })), { ok: false, error: 'NETWORK' });
  assert.deepEqual(await callApi('', {}, async () => { throw new Error('must not be called'); }), { ok: false, error: 'NOT_CONFIGURED' });
});

test('every error code has a clear russian message', () => {
  for (const code of ['NOT_VERIFIED', 'TOO_MANY_ATTEMPTS', 'BAD_REQUEST', 'NETWORK', 'NOT_CONFIGURED', 'SOMETHING_ELSE']) {
    assert.ok(errorMessage(code).length > 20, code);
  }
  assert.match(errorMessage('NOT_VERIFIED'), /телефон/);
  assert.match(errorMessage('TOO_MANY_ATTEMPTS'), /час/);
});

test('the wrong-credentials message asks for the last 4 digits, not the whole phone', () => {
  assert.match(errorMessage('NOT_VERIFIED'), /4 цифры/);
});
