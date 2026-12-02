/*
 * Client session + so'rov imzosi (lib/clientSession.js) va resilientFetch.beforeAttempt.
 *   node --test tests/clientSession.test.mjs
 * Imzo SERVER bilan bir xil formulada tekshiriladi (lakmago-server/src/services/clientSession.js):
 *   HMAC-SHA256(sigKey, METHOD \n yo'l+query \n ts \n nonce \n sha256hex(tana)) → base64url
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import nodeCrypto from 'node:crypto';

globalThis.localStorage = (() => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; })();
globalThis.location = new URL('https://lokma.uz/menu');

const CS = await import('../src/lib/clientSession.js');
const { resilientFetch } = await import('../src/lib/resilientFetch.js');

const SIG_KEY = nodeCrypto.randomBytes(32).toString('base64url');
const serverSig = ({ method, path, ts, nonce, body = '' }) => {
  const bodyHash = nodeCrypto.createHash('sha256').update(body).digest('hex');
  return nodeCrypto.createHmac('sha256', Buffer.from(SIG_KEY, 'base64url')).update(`${method}\n${path}\n${ts}\n${nonce}\n${bodyHash}`).digest('base64url');
};

test('signingPath: brauzer yuboradigan kodlangan yo‘l, API bazasisiz', () => {
  assert.equal(CS.signingPath('/api', '/restaurants?category=milliy&limit=20'), '/restaurants?category=milliy&limit=20');
  assert.equal(CS.signingPath('https://apilokma.poppolizol.uz/api', '/dishes/all?q=osh palov'), '/dishes/all?q=osh%20palov');
  assert.equal(CS.signingPath('https://x.uz/api', '/restaurants/64ab'), '/restaurants/64ab');
  assert.equal(CS.signingPath('/api', '/search?q=лагман'), '/search?q=%D0%BB%D0%B0%D0%B3%D0%BC%D0%B0%D0%BD');
});

test('imzo server formulasi bilan aynan mos (GET va POST)', async () => {
  CS._resetForTest();
  CS._setSessionForTest({ token: 'cs-token', sigKey: SIG_KEY, exp: Date.now() + 600_000, skewMs: 0 });
  const g = await CS.signedHeaders({ apiBase: '/api', method: 'get', path: '/restaurants?limit=20' });
  assert.equal(g['X-Lokma-Session'], 'cs-token');
  assert.match(g['X-Lokma-Nonce'], /^[a-f0-9]{32}$/);
  assert.equal(g['X-Lokma-Sig'], serverSig({ method: 'GET', path: '/restaurants?limit=20', ts: g['X-Lokma-Ts'], nonce: g['X-Lokma-Nonce'] }));
  const body = JSON.stringify({ items: [{ dishId: 'a', qty: 2 }], note: 'ош' });
  const p = await CS.signedHeaders({ apiBase: '/api', method: 'POST', path: '/orders', body });
  assert.equal(p['X-Lokma-Sig'], serverSig({ method: 'POST', path: '/orders', ts: p['X-Lokma-Ts'], nonce: p['X-Lokma-Nonce'], body }));
});

test('soat farqi: server vaqti bo‘yicha ts', async () => {
  CS._setSessionForTest({ token: 't', sigKey: SIG_KEY, exp: Date.now() + 600_000, skewMs: -3_600_000 });
  const h = await CS.signedHeaders({ apiBase: '/api', path: '/x' });
  assert.ok(Math.abs(Number(h['X-Lokma-Ts']) - (Date.now() - 3_600_000) / 1000) < 3);
});

test('sessiya yo‘q yoki muddati o‘tgan — header qo‘shilmaydi (so‘rov avvalgidek)', async () => {
  CS._resetForTest();
  assert.deepEqual(await CS.signedHeaders({ apiBase: '/api', path: '/x' }), {});
  CS._setSessionForTest({ token: 'old', sigKey: SIG_KEY, exp: Date.now() - 1 });
  assert.deepEqual(await CS.signedHeaders({ apiBase: '/api', path: '/x' }), {});
});

test('ensureClientSession: eski server (404) — jim o‘chadi, qayta so‘ramaydi', async () => {
  CS._resetForTest();
  let calls = 0;
  globalThis.fetch = async () => { calls++; return { status: 404, ok: false, json: async () => ({}) }; };
  assert.equal(await CS.ensureClientSession({ apiBase: '/api' }), null);
  assert.equal(await CS.ensureClientSession({ apiBase: '/api' }), null);
  assert.equal(calls, 1);
});

test('ensureClientSession: muvaffaqiyat, dedup, enforce eslab qolinadi', async () => {
  CS._resetForTest();
  let calls = 0; let sentBody = null;
  globalThis.fetch = async (url, init) => {
    calls++; sentBody = JSON.parse(init.body);
    await new Promise((r) => setTimeout(r, 20));
    return { status: 200, ok: true, json: async () => ({ clientToken: 'T', sigKey: SIG_KEY, expiresIn: 900, now: Date.now(), modes: { gate: 'enforce', signature: 'enforce' } }) };
  };
  const [a, b] = await Promise.all([CS.ensureClientSession({ apiBase: '/api' }), CS.ensureClientSession({ apiBase: '/api' })]);
  assert.equal(calls, 1, 'parallel so‘rovlar — bitta sessiya so‘rovi');
  assert.equal(a.token, 'T'); assert.equal(b.token, 'T');
  assert.ok(CS.hasSession());
  assert.equal(CS.serverEnforces(), true);
  assert.ok('clientType' in sentBody && !('phone' in sentBody), 'faqat texnik ma‘lumot (guest-first)');
});

test('ensureClientSession: tarmoq xatosi — null, 10 s ichida qayta bombardimon yo‘q', async () => {
  CS._resetForTest();
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new TypeError('Failed to fetch'); };
  assert.equal(await CS.ensureClientSession({ apiBase: '/api' }), null);
  assert.equal(await CS.ensureClientSession({ apiBase: '/api' }), null);
  assert.equal(calls, 1);
});

test('resilientFetch: har qayta urinishda imzo YANGIDAN (nonce takrorlanmaydi)', async () => {
  const seen = [];
  let n = 0;
  globalThis.fetch = async (_u, init) => { seen.push(init.headers['X-Lokma-Nonce']); n++; return { status: n < 2 ? 503 : 200, ok: n >= 2 }; };
  let k = 0;
  const res = await resilientFetch('/api/x', { headers: { A: '1' }, beforeAttempt: async () => ({ 'X-Lokma-Nonce': `n${++k}` }) });
  assert.equal(res.status, 200);
  assert.deepEqual(seen, ['n1', 'n2']);
});

test('resilientFetch: beforeAttempt xato bersa ham so‘rov ketadi', async () => {
  globalThis.fetch = async (_u, init) => ({ status: 200, ok: true, h: init.headers });
  const res = await resilientFetch('/api/x', { headers: { A: '1' }, beforeAttempt: async () => { throw new Error('x'); } });
  assert.equal(res.status, 200);
  assert.equal(res.h.A, '1');
});
