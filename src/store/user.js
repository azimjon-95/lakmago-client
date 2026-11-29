import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { api, clearAuthTokens } from '@/api';


function initialsOf(first, last) {
  const f = (first || '').trim()[0] || '';
  const l = (last || '').trim()[0] || '';
  return (f + l).toUpperCase() || 'US';
}

// Sahifa oçilişidagi boşlanğiç holat (sinxron). Agar Telegram WebApp mavjud bŏlsa,
// initDataUnsafe.user'dan ism/familiya/rasm darhol olinadi — bu hali server tomonidan
// tasdiqlanmagan (mahalliy kŏrsatiş uçun). Telefon/manzil Telegramda yŏq, bŏş boshlanadi.
function getInitialUser() {
  const tg = typeof window !== 'undefined' ? window.Telegram?.WebApp : undefined;
  const tgUser = tg?.initDataUnsafe?.user;

  if (tgUser) {
    return {
      telegramId: String(tgUser.id),
      firstName: tgUser.first_name || '',
      lastName: tgUser.last_name || '',
      username: tgUser.username || '',
      languageCode: tgUser.language_code || 'uz',
      isPremium: Boolean(tgUser.is_premium),
      photoUrl: tgUser.photo_url || null,
      photoInitials: initialsOf(tgUser.first_name, tgUser.last_name),
      phone: null,
      addresses: [],
      defaultAddressId: null,
      verified: false
    };
  }

  return {
    telegramId: null,
    firstName: 'Mehmon',
    lastName: '',
    username: '',
    languageCode: 'uz',
    isPremium: false,
    photoUrl: null,
    photoInitials: 'ME',
    phone: null,
    addresses: [],
    defaultAddressId: null,
    favorites: { restaurants: [], dishes: [] },
    verified: false
  };
}














export const useUser = create(
  persist(
    (set, get) => ({
  user: getInitialUser(),
  authStatus: 'pending',
  /*
   * Oxirgi tanlañan tŏlov usuli.
   *
   * Standart 'cash' — ILGARI 'payme' edi va bu XATOGA olib
   * kelardi: qiymat localStorage'da saqlanadi, şuniñ uçun
   * Payme umuman ulanmagan bŏlsa ham savat sahifasi uni
   * boşlanğiç tanlov qilib olardi va buyurtma "payme hali
   * ulanmagan" xatosi bilan qaytardi.
   *
   * 'cash' har doim mavjud, şuniñ uçun xavfsiz standart.
   * Haqiqiy tanlov baribir /payments/status rŏyxatiga qarab
   * moslaştiriladi (CartPage'dagi useEffect).
   */
  lastPaymentMethod: 'cash',

  setUser: (user) => set({ user }),

  updateUser: (patch) => set((state) => ({ user: { ...state.user, ...patch } })),

  // Manzil qŏşiş — avval lokal (tez kŏrinadi), keyin serverga saqlanadi
  // ===== SEVIMLILAR =====
  // { restaurants: [id], dishes: [id] } — localStorage'da saqlanadi
  toggleFavorite: (kind, id) =>
    set((state) => {
      const key = kind === 'dish' ? 'dishes' : 'restaurants';
      const cur = state.user.favorites?.[key] || [];
      const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
      return {
        user: {
          ...state.user,
          favorites: { ...(state.user.favorites || {}), [key]: next },
        },
      };
    }),

  isFavorite: (kind, id) => {
    const f = get().user.favorites || {};
    const key = kind === 'dish' ? 'dishes' : 'restaurants';
    return (f[key] || []).includes(id);
  },

  addAddress: async (address) => {
    const tempId = 'addr' + Date.now();
    const newAddr = { ...address, id: tempId };
    set((state) => ({
      user: {
        ...state.user,
        addresses: [...state.user.addresses, newAddr],
        defaultAddressId: tempId,
      },
    }));

    // Serverga saqlaymiz — boşqa qurilmada ham kŏrinadi
    try {
      const res = await api.createAddress({
        title: address.title,
        address: address.address,
        street: address.street || '',
        city: address.city || '',
        entrance: address.entrance || '',
        floor: address.floor || '',
        flat: address.flat || '',
        note: address.note || '',
        labelId: address.labelId || 'other',
        ...(address.lat ? { lat: address.lat, lng: address.lng } : {}),
      });
      // Server javobini ŏrnatamiz (haqiqiy _id bilan)
      if (res?.addresses) {
        set((state) => ({
          user: {
            ...state.user,
            addresses: res.addresses.map((a) => ({ ...a, id: String(a._id) })),
            defaultAddressId: res.defaultAddressId ? String(res.defaultAddressId) : tempId,
          },
        }));
      }
    } catch {
      // Server yŏq — lokal saqlanган holat qoladi (offline işlaydi)
    }
  },

  // Serverdan manzillarni yuklaş (ilova oçilganda)
  loadAddresses: async () => {
    try {
      const res = await api.getAddresses();
      if (res?.addresses) {
        set((state) => ({
          user: {
            ...state.user,
            addresses: res.addresses.map((a) => ({ ...a, id: String(a._id) })),
            defaultAddressId: res.defaultAddressId ? String(res.defaultAddressId) : state.user.defaultAddressId,
          },
        }));
      }
    } catch { /* offline — lokal holat qoladi */ }
  },

  removeAddress: async (id) => {
    try {
      await api.deleteAddress(id);
    } catch { /* offline */ }
    set((state) => {
      const addresses = state.user.addresses.filter((a) => a.id !== id);
      const defaultAddressId =
        state.user.defaultAddressId === id ? addresses[0]?.id ?? null : state.user.defaultAddressId;
      return { user: { ...state.user, addresses, defaultAddressId } };
    });
  },

    /*
   * Mavjud manzilni TAHRIRLAŞ (buyurtma tasdiqlaş qadamidan).
   *
   * Avval lokal yañilanadi (mijoz ŏzgarişni DARHOL kŏradi), keyin
   * serverga PATCH. Server javobi kelsa — u haqiqat manbai: rŏyxat
   * server bilan almashtiriladi. Server yŏq/xato bŏlsa — lokal holat
   * qoladi (addAddress bilan bir xil offline qoidasi), lekin xato
   * YUTILMAYDI: natija `{ ok, synced }` sifatida qaytadi, çaqiruvçi
   * "saqlanmadi" deb ogohlantira oladi.
   *
   * `id` ŏzgarmaydi va defaultAddressId ga tegilmaydi.
   * Faqat ruxsat etilgan maydonlar yuboriladi (server zod sxemasi bilan
   * bir xil) — tasodifan `id`/`_id` serverga ketib qolmasin.
   */
  updateAddress: async (id, patch) => {
    const ALLOWED = ['title', 'address', 'street', 'city', 'note', 'labelId', 'lat', 'lng'];
    const clean = {};
    for (const k of ALLOWED) if (patch[k] !== undefined) clean[k] = patch[k];

    let exists = false;
    set((state) => {
      exists = state.user.addresses.some((a) => a.id === id);
      if (!exists) return state;
      return {
        user: {
          ...state.user,
          addresses: state.user.addresses.map((a) => (a.id === id ? { ...a, ...clean } : a)),
        },
      };
    });
    if (!exists) return { ok: false, synced: false };

    try {
      const res = await api.updateAddress(id, clean);
      if (res?.addresses) {
        set((state) => ({
          user: {
            ...state.user,
            addresses: res.addresses.map((a) => ({ ...a, id: String(a._id) })),
            // Tanlañan manzil ŏzgarmasin: id server javobida ham bir xil
            defaultAddressId: state.user.defaultAddressId,
          },
        }));
      }
      return { ok: true, synced: true };
    } catch {
      // Lokal saqlañan (yoki vaqtinçalik id — serverda hali yŏq)
      return { ok: true, synced: false };
    }
  },

  setDefaultAddress: async (id) => {
    set((state) => ({ user: { ...state.user, defaultAddressId: id } }));
    try {
      await api.setDefaultAddress(id);
    } catch { /* offline */ }
  },

  setAuthStatus: (authStatus) => set({ authStatus }),

  /*
   * logout() — serverdagi Session'ni bekor qiladi (Session.revokedAt), mahalliy tokenlarni va foydalanuvçi holatini
   * tozalaydi. Çiqişdan keyin holat 'failed' (MEHMON) — 'pendinğ emas: 'pendinğ kiriş tekşirilayotganini bildirib,
   * ilovani "kutiş"da qoldirardi. Savat, keş va boşqalarni tozalaş — lib/session.js (signOut).
   */
  logout: async () => {
    try {
      await api.logoutSession().catch(() => {}); // server bilan boğlanmasa ham lokal tozalaş davom etadi
      clearAuthTokens();
    } finally {
      set({ user: getInitialUser(), authStatus: 'failed' });
    }
  },
  setLastPaymentMethod: (lastPaymentMethod) => set({ lastPaymentMethod })
    }),
    {
      name: 'lokmago_user',
      storage: createJSONStorage(() => localStorage),
      // Faqat kerakli maydonlarni saqlaymiz.
      // Manzillar va telefon — bir marta kiritilsa hamma joyda kŏrinadi.
      partialize: (state) => ({
        user: {
          addresses: state.user.addresses,
          defaultAddressId: state.user.defaultAddressId,
          phone: state.user.phone,
          favorites: state.user.favorites,
        },
        lastPaymentMethod: state.lastPaymentMethod,
      }),
      // Saqlañan ma'lumotni Telegram profili bilan birlaştiramiz:
      // ism/rasm har safar Telegram'dan yañilanadi, manzil saqlañanidan olinadi.
      merge: (persisted, current) => ({
        ...current,
        ...persisted,
        user: {
          ...current.user,
          ...(persisted?.user || {}),
        },
      }),
    },
  ),
);

/*
 * Auth fundamenti (2-bosqich) spetsifikatsiyasidagi nomlar bilan
 * — authStatus'dan hisoblañan, reaktiv selektor hook'lar.
 * Mavjud authStatus/setAuthStatus pattern ATAYLAB ŏzgartirilmadi
 * (App.jsx va boşqa joylarda işlatiladi) — bu FAQAT qulay
 * nomlañan qŏşimça ustiga qurilgan qatlam.
 */
export const useIsAuthenticated = () => useUser((s) => s.authStatus === 'done');
export const useIsAuthLoading = () => useUser((s) => s.authStatus === 'pending');
