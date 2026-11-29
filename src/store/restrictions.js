import { create } from 'zustand';

/*
 * Bloklañan mijoz holati (server: code USER_BLOCKED + sabab).
 * api/index.js apiFetch har qanday javobda USER_BLOCKED ni kŏrsa şu yerga yozadi,
 * App esa butun ekranli "Hisob bloklañan" oynasini kŏrsatadi.
 */
export const useRestrictions = create((set) => ({
  blocked: null, // { reason, at }
  setBlocked: (blocked) => set({ blocked }),
}));
