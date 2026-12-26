/*
 * Capacitor plagini async funksiyadan yalang'och qaytarilmasin: proxy'da `then` bor, `await` osilib qoladi
 * (2026-12: shu sabab push tokeni va jim yangilanish native ilovada umuman ishlamagan).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = (p) => readFileSync(new URL(`../src/lib/${p}`, import.meta.url), 'utf8');

for (const [file, bare] of [['promoPush.js', /return PN;/], ['liveUpdate.js', /return plugin;/], ['appUpdate.js', /return plugin;/]]) {
  test(`${file}: plagin qutida qaytariladi`, () => {
    assert.doesNotMatch(src(file), bare);
    assert.doesNotMatch(src(file), /const (P|U|AppUpdate) = await (plugin|updater)\(\)/);
  });
}

/* Matnga emas, XULQGA: haqiqiy Capacitor proxy bilan openStore/storeInfo tugashi va native chaqiruv ketishi shart */
test('appUpdate: native ko‘prikda do‘kon tekshiruvi va «Yangilash» osilib qolmaydi', async () => {
  const sent = [];
  globalThis.window = globalThis;
  globalThis.androidBridge = { postMessage() {} };
  const { Capacitor } = await import('@capacitor/core');
  Capacitor.PluginHeaders = [{ name: 'AppUpdate', methods: ['getAppUpdateInfo', 'openAppStore'].map((name) => ({ name, rtype: 'promise' })) }];
  Capacitor.nativePromise = async (_plugin, method) => { sent.push(method); return { updateAvailability: 2, currentVersionName: '1.1.8', flexibleUpdateAllowed: true }; };
  const { build } = await import('vite');
  const out = await build({
    configFile: false, logLevel: 'silent', resolve: { alias: { '@': new URL('../src', import.meta.url).pathname } },
    build: { write: false, minify: false, ssr: new URL('../src/lib/appUpdate.js', import.meta.url).pathname, rollupOptions: { output: { inlineDynamicImports: true } } },
    ssr: { external: ['@capacitor/core'], noExternal: ['@capawesome/capacitor-app-update'] },
  });
  const { writeFileSync, rmSync } = await import('node:fs');
  const file = new URL('./.appupdate-bundle.mjs', import.meta.url);
  writeFileSync(file, (Array.isArray(out) ? out[0] : out).output[0].code);
  try {
    const m = await import(file.href);
    const inTime = (p) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('osilib qoldi')), 2000).unref())]);
    assert.equal((await inTime(m.storeInfo())).store.flexibleAllowed, true);
    assert.equal(await inTime(m.openStore('https://play.google.com/store/apps/details?id=lokma.uz')), true);
    assert.deepEqual(sent, ['getAppUpdateInfo', 'openAppStore']);
  } finally { rmSync(file, { force: true }); }
});
