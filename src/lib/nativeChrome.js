/*
 * ═══ iOS 26 ILOVA: pastki menyu va bosh sahifa headeri — tizimning O'Z elementlari (UITabBar, UIGlassEffect) ═══
 * Veb elementlar joyida qoladi (layout, mantiq, oynalar), faqat ko'rinmaydi. Native tomon ularning o'rni va matnini oladi,
 * bosilganda veb tugmasi .click() qilinadi — mantiq ikkilanmaydi. Veb elementni biror narsa yopsa (oyna, splash, sheet),
 * native qism ham yashirinadi. Plagin yo'q (eski binar, Android, Telegram, brauzer) yoki iOS < 26 — hech narsa o'zgarmaydi.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';

const rectOf = (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };

/** Element haqiqatan ko'rinib turibdimi (ustida boshqa qatlam yo'qmi). opacity:0 element ham hit-test'da qatnashadi. */
function onTop(el) {
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return false;
  const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
  return !!hit && el.contains(hit);
}

export function readChrome() {
  const covered = document.documentElement.classList.contains('chrome-hidden');
  const state = { tabs: null, header: null };

  const host = document.querySelector('.bottom-nav--host:not(.is-hidden)');
  const buttons = host ? [...host.querySelectorAll('.fnav__tab')] : [];
  if (!covered && buttons.length && buttons.some(onTop)) {
    state.tabs = {
      items: buttons.map((b) => ({
        id: b.dataset.testid, title: b.getAttribute('aria-label') || '', badge: b.querySelector('.fnav__badge')?.textContent || '',
      })),
      selected: buttons.findIndex((b) => b.classList.contains('is-active')),
    };
  }

  const header = document.querySelector('.home .home-header');
  const addr = header?.querySelector('.home-header__addr');
  if (!covered && addr && onTop(addr)) {
    const district = header.querySelector('.dsel-chip');
    const lang = header.querySelector('.lang-switch__trigger');
    state.header = {
      frame: rectOf(header),
      address: { frame: rectOf(addr), label: addr.querySelector('.home-header__addr-label')?.textContent.trim() || '', value: addr.querySelector('.home-header__addr-text')?.textContent || '' },
      district: district ? { frame: rectOf(district), title: district.textContent.trim() } : null,
      lang: lang ? { frame: rectOf(lang), title: lang.getAttribute('aria-label') || '' } : null,
    };
  }
  return state;
}

const TARGETS = { address: '.home-header__addr', district: '.home-header .dsel-chip', lang: '.home-header .lang-switch__trigger' };

export async function startNativeChrome(plugin) {
  if (!(await plugin.isSupported()).supported) return null;
  await plugin.addListener('tap', ({ target }) => {
    const el = target.startsWith('fnav-') ? document.querySelector(`[data-testid="${target}"]`) : document.querySelector(TARGETS[target]);
    el?.click();
  });
  let last = '';
  let frame = 0;
  const send = async () => {
    frame = 0;
    const state = readChrome();
    const json = JSON.stringify(state);
    if (json === last) return;
    last = json;
    try {
      await plugin.update(state);
      // Native chizilgach veb nusxasi yashirinadi (xato bo'lsa veb ko'rinishida qoladi)
      document.documentElement.classList.add('native-chrome');
    } catch {
      document.documentElement.classList.remove('native-chrome');
      last = '';
    }
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(send); };
  new MutationObserver(schedule).observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  setInterval(schedule, 250);   // animatsiya tugashi kabi DOM hodisasi bo'lmagan o'zgarishlar
  schedule();
  return { sync: send };
}

export function initNativeChrome() {
  if (Capacitor.getPlatform() !== 'ios' || !Capacitor.isPluginAvailable('NativeChrome')) return;
  startNativeChrome(registerPlugin('NativeChrome')).catch(() => {});
}
