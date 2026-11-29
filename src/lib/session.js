import { useUser } from '@/store/user';
import { useCart } from '@/store/cart';
import { queryClient } from '@/lib/queryClient';
import { clearTgLoginCache } from '@/lib/tgLinkAuth';

/*
 * Hisobdan ÇIQIŞ (va hisob ŏçirilgandan keyin): hamma narsa tozalanadi, ilova MEHMON holatiga qaytadi.
 *  • server sessiyasi bekor qilinadi, tokenlar ŏçadi (store.logout);
 *  • savat tozalanadi (keyingi hisobga oldiñi savat ŏtib ketmasin);
 *  • TanStack keş tozalanadi (oldingi foydalanuvçiniñ buyurtmalari/profili kŏrinmasin);
 *  • kiriş oynasiniñ vaqtinçalik holati tozalanadi.
 */
export async function signOut() {
  await useUser.getState().logout();
  try { useCart.getState().clear(); } catch { /* */ }
  try { queryClient.clear(); } catch { /* */ }
  try { clearTgLoginCache(); } catch { /* */ }
  try { sessionStorage.removeItem('lokma_profile_auth_prompt'); } catch { /* */ }
}
