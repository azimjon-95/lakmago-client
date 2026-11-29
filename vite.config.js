import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import fontScale from './build/postcssFontScale.mjs';

// Client 5173-portda ishlaydi. /api va /bot sŏrovlari backend (4000)ga uzatiladi.
// Backend ŏçiq bŏlsa, api/index.js mock ma'lumotga tushadi.
// Har build'ga noyob belgi — qurilmadagi katalog keşi (lib/queryPersist.js) yañi deploy'da eskisini işlatmasin
const APP_BUILD = process.env.VERCEL_GIT_COMMIT_SHA || `local-${Date.now()}`;

/*
 * NATIVE MOSLIK IZI — ilova içidagi native qism (Capacitor + plaginlar) qaysi tŏplam.
 * Jim yañilaniş (lib/liveUpdate.js) yañi veb-versiyani faqat izi BIR XIL native ilovaga
 * qŏllaydi: yañi plagin qŏşilgan veb-kod eski native ilovada işlamaydi → u holda
 * dŏkon orqali yañilaş taklif qilinadi. major.minor — patch farqi izni ŏzgartirmaydi.
 */
export function nativeFingerprint(root = process.cwd()) {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const names = Object.keys(pkg.dependencies || {})
    .filter((n) => /^@capacitor\/|^@capawesome\/|^@capgo\/|^capacitor-/.test(n) && n !== '@capacitor/cli')
    .sort();
  const parts = names.map((n) => {
    let v = '';
    try { v = JSON.parse(fs.readFileSync(path.join(root, 'node_modules', n, 'package.json'), 'utf8')).version; } catch { v = String(pkg.dependencies[n]).replace(/^[^\d]*/, ''); }
    return `${n}@${v.split('.').slice(0, 2).join('.')}`;
  });
  return crypto.createHash('sha256').update(parts.join('|')).digest('hex').slice(0, 16);
}
const NATIVE_FP = nativeFingerprint();

/*
 * API boşqa domenda bŏlsa (masalan https://api....), uña ham ulaniş HTML bilan birga
 * oldindan oçiladi — birinçi sŏrov JS yuklanişini kutib, keyin ulaniş ochmaydi.
 */
function apiPreconnect(mode) {
  return {
    name: 'lokma-api-preconnect',
    transformIndexHtml(html) {
      const api = loadEnv(mode, process.cwd(), 'VITE_').VITE_API_URL || process.env.VITE_API_URL || '';
      let origin = '';
      try { origin = /^https?:\/\//.test(api) ? new URL(api).origin : ''; } catch { origin = ''; }
      if (!origin) return html;
      return html.replace('</head>', `    <link rel="preconnect" href="${origin}" crossorigin />\n  </head>`);
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), apiPreconnect(mode)],
  define: { __APP_BUILD__: JSON.stringify(APP_BUILD), __NATIVE_FP__: JSON.stringify(NATIVE_FP) },
  css: { postcss: { plugins: [fontScale()] } },
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  server: {
    host: '127.0.0.1',   // Windows'da localhost (::1) muammosini oldini oladi
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': { target: 'http://localhost:4000', changeOrigin: true },
      '/bot': { target: 'http://localhost:4000', changeOrigin: true },
    },
  },
}));
