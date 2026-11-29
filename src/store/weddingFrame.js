import { create } from 'zustand';

/*
 * Tŏyxonalar iframe'i ilova içida DOIM tirik turadi (fonda isitiladi),
 * sahifa oçilganda faqat kŏrinadi — şuniñ uçun oçiliş darhol bŏladi
 * va ma'lumotlar (tŏyxonalar rŏyxati) oldindan yuklañan bŏladi.
 *   visible — foydalanuvçi şu paytda tŏyxonalar sahifasida
 *   path    — iframe içida oçilişi kerak bŏlgan sahifa ("/" | "/venue/<slug>")
 */
/*
 *   canGoBack — iframe içida orqaga qaytiş mumkinmi (masalan tŏyxona sahifasidan rŏyxatga);
 *   goBack    — iframe'ni bir qadam orqaga qaytariş (WeddingHost ŏrnatadi).
 * Telegram "Назад" tugmasi avval iframe içida qaytaradi, keyiñina Lokma'ga chiqadi.
 */
export const useWeddingFrame = create((set) => ({
  visible: false,
  path: '/',
  canGoBack: false,
  goBack: null,
  /*
   * tone — sayt tepasidagi fon: 'dark' (rasm ustida) | 'light' (och fon ustida).
   * Telegram sarlavha rañi şuña moslanadi: tŏq -> oq soat/antenna/"Назад",
   * oç -> qora. Sayt aylantirilganda ŏzi yañilab turadi.
   */
  tone: 'dark',
  setVisible: (visible) => set({ visible }),
  setPath: (path) => set({ path }),
  setCanGoBack: (canGoBack) => set({ canGoBack }),
  setGoBack: (goBack) => set({ goBack }),
  setTone: (tone) => set({ tone: tone === 'light' ? 'light' : 'dark' }),
}));
