import { create } from 'zustand';

/*
 * Bir martalik "Hozirgi joyim" manzili (lib/oneTimeAddress.js qoidalari).
 * ATAYLAB `persist` YŎQ: ilova qayta oçilganda yoki buyurtmadan keyin u ŏz-ŏzidan yŏqoladi va
 * heç qaçon saqlañan manzillarga (store/user.js) aralashmaydi.
 */
export const useOneTimeAddress = create((set) => ({
  address: null,
  set: (address) => set({ address }),
  clear: () => set({ address: null }),
}));
