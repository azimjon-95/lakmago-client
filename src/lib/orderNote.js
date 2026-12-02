/*
 * ═══ Buyurtmaga IXTIYORIY izoh (restoranga) ═══
 *
 * Har restoran uchun alohida: "achchiq bo'lmasin", "sous alohida". Server buni `customerNote` sifatida
 * saqlaydi va restoranga (panel, Telegram bot) "Mijoz izohi" deb ko'rsatadi — FAQAT to'lov tasdiqlangach (1-qoida).
 *
 * Qoidalar:
 *   • ixtiyoriy — bo'sh izoh umuman yuborilmaydi (eski oqim o'zgarmaydi);
 *   • narx/to'lovga ta'sir QILMAYDI;
 *   • qoralama saqlanadi: karta to'lovida savat saqlanadi (3-qoida), izoh ham yo'qolmasin.
 *     Savat tozalansa yoki buyurtma yakunlansa — qoralama ham o'chadi;
 *   • storage ishlamasa (private rejim) — xotirada ishlaydi, ilova to'xtamaydi.
 */
export const NOTE_MAX = 200;
const STORAGE_KEY = 'lokma_order_notes_v1';
const TTL_MS = 24 * 60 * 60 * 1000;

// Server (lib/customerNote.js) bilan bir xil: boshqaruv, zero-width, bidi belgilari
// eslint-disable-next-line no-control-regex
const INVISIBLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F​-‏‪-‮⁠-⁤⁦-⁩﻿]/g;

/** Yuborishdan oldin: tozalaydi va NOTE_MAX gacha qisqartiradi. Bo'sh bo'lsa ''. */
export function cleanNote(raw) {
  if (typeof raw !== 'string') return '';
  let s = raw.normalize('NFC').replace(/\r\n?/g, '\n').replace(INVISIBLE, '');
  s = s.replace(/\t/g, ' ').replace(/ {2,}/g, ' ');
  s = s.split('\n').map((l) => l.trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  const cps = Array.from(s);
  return cps.length > NOTE_MAX ? cps.slice(0, NOTE_MAX).join('').trimEnd() : s;
}

/** Yozish paytida: faqat uzunlik chegarasi (bo'sh joylarni mijoz yozayotganda "yeb" yubormaymiz). */
export function limitTyping(raw) {
  const s = typeof raw === 'string' ? raw.replace(INVISIBLE, '') : '';
  const cps = Array.from(s);
  return cps.length > NOTE_MAX ? cps.slice(0, NOTE_MAX).join('') : s;
}

export const noteLength = (s) => Array.from(typeof s === 'string' ? s : '').length;

/** Tez taklifni matnga qo'shadi: ", " bilan; allaqachon bor bo'lsa — qayta qo'shmaydi; sig'masa — o'zgarishsiz. */
export function appendChip(current, chip) {
  const cur = cleanNote(current);
  const c = String(chip || '').trim();
  if (!c) return cur;
  if (cur.toLowerCase().includes(c.toLowerCase())) return cur;
  const next = cur ? `${cur.replace(/[,.;\s]+$/, '')}, ${c.charAt(0).toLowerCase()}${c.slice(1)}` : c;
  return noteLength(next) <= NOTE_MAX ? next : cur;
}

/** { [restaurantId]: cleanNote } — faqat bo'sh bo'lmaganlari. Savatda yo'q restoranlar tashlanadi. */
export function notesForGroups(notes, groups) {
  const out = {};
  for (const g of groups || []) {
    const id = String(g?.restaurant?.id ?? g?.restaurant?._id ?? '');
    const v = cleanNote(notes?.[id]);
    if (id && v) out[id] = v;
  }
  return out;
}

/* ───── qoralama (localStorage, TTL 24 soat) ───── */
let memory = {};
const store = () => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; } };

export function loadNoteDrafts(now = Date.now()) {
  let data = memory;
  try { const raw = store()?.getItem(STORAGE_KEY); if (raw) data = JSON.parse(raw); } catch { /* buzilgan yozuv */ }
  const out = {};
  for (const [id, v] of Object.entries(data && typeof data === 'object' ? data : {})) {
    if (v && typeof v.t === 'string' && now - Number(v.ts) < TTL_MS && cleanNote(v.t)) out[id] = limitTyping(v.t);
  }
  return out;
}

export function saveNoteDrafts(notes, now = Date.now()) {
  const data = {};
  for (const [id, t] of Object.entries(notes || {})) if (cleanNote(t)) data[id] = { t: limitTyping(t), ts: now };
  memory = data;
  try {
    const s = store();
    if (!s) return;
    if (Object.keys(data).length) s.setItem(STORAGE_KEY, JSON.stringify(data)); else s.removeItem(STORAGE_KEY);
  } catch { /* storage to'la/yopiq — xotira nusxasi qoladi */ }
}

export function clearNoteDrafts() { saveNoteDrafts({}); }
