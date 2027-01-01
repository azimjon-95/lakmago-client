"""Native chrome ko'prigi (soxta plagin bilan): holat, bosish, oyna ochilganda yashirinish. Avval: npx vite --port 5198
  python3 tests/nativeChrome.browser.py"""
import sys
exec(open('tests/heroHeader.browser.py').read().split('bad = 0')[0])
bad = 0
def check(n, c, e=''):
    global bad; print(('  ok ' if c else '  FAIL ') + n + ('' if c else f'  {e}')); bad += 0 if c else 1
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    ctx.add_init_script("sessionStorage.setItem('lokmago_splash_seen','1');")
    ctx.route(lambda u: u.startswith(URL + '/api/'), api)
    ctx.route(lambda u: 'socket.io' in u or not u.startswith((URL, 'data:', 'blob:')), lambda r: r.abort())
    page = ctx.new_page(); page.goto(URL + '/?app=1'); page.wait_for_selector('.home-section-header'); page.wait_for_timeout(3000)
    page.evaluate("""async () => { const m = await import('/src/lib/nativeChrome.js'); window.__s = []; window.__tap = null;
      await m.startNativeChrome({ isSupported: async () => ({ supported: true }), addListener: async (_, f) => { window.__tap = f; }, update: async (s) => { window.__s.push(s); } }); }""")
    page.wait_for_timeout(800)
    last = lambda: page.evaluate('() => window.__s.at(-1)')
    s = last()
    check('4 ta tab, bittasi tanlangan', s['tabs'] and len(s['tabs']['items']) == 4 and s['tabs']['selected'] == 0, s['tabs'])
    check('header: manzil, tuman, til', s['header'] and s['header']['address']['label'] and s['header']['district'] and s['header']['lang'], s['header'])
    check('veb nusxasi yashirindi', page.evaluate("() => getComputedStyle(document.querySelector('.fnav')).opacity") == '0')
    page.evaluate("() => window.__tap({ target: 'district' })"); page.wait_for_selector('.dsel-sheet'); page.wait_for_timeout(800)
    s = last(); check('oyna ochiq: native qismlar yashirin', s['header'] is None and s['tabs'] is None, s)
    page.keyboard.press('Escape'); page.mouse.click(20, 20); page.wait_for_timeout(1200)
    check('oyna yopildi: qaytdi', last()['header'] and last()['tabs'], last())
    page.evaluate("() => window.__tap({ target: 'fnav-search' })"); page.wait_for_timeout(2500)
    s = last(); check('boshqa tabga o‘tdi, home headeri yo‘q', s['tabs'] and s['tabs']['selected'] == 1 and s['header'] is None, s)
    b.close()
print('Hammasi o‘tdi' if not bad else f'{bad} ta XATO'); sys.exit(1 if bad else 0)
