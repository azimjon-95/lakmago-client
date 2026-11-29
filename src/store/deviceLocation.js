import { create } from 'zustand';

/*
 * Telefonniñ OXIRGI aniq joylaşuvi (faqat XOTIRADA, `persist` YŎQ): GPS tekşiruvi (useAddressGpsCheck), "Hozirgi joyim"
 * (useCurrentLocation) va ilova oçilganda jim oliñan nuqta (lib/sessionLocation.js) şu yerga yozadi.
 * Buyurtma yuborilganda server şu nuqta bilan yetkaziş manzili orasidagi masofani saqlaydi (restoran ogohlantiriladi).
 * { lat, lng, accuracy (m), at (ms) }
 */
export const useDeviceLocation = create((set) => ({
  fix: null,
  set: (fix) => {
    if (fix && Number.isFinite(fix.lat) && Number.isFinite(fix.lng) && !(fix.lat === 0 && fix.lng === 0)) {
      set({ fix: { lat: fix.lat, lng: fix.lng, accuracy: Number.isFinite(fix.accuracy) ? fix.accuracy : null, at: fix.at ?? Date.now() } });
    }
  },
  clear: () => set({ fix: null }),
}));
