"""
Bosh sahifa headeri: yopishib turishi, xira orqa fon, o'lchamlar, bosish javobi. Avval: npx vite --port 5198
  python3 tests/heroHeader.browser.py [skrinshot papkasi]
"""
import sys, os, base64
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shot'; os.makedirs(OUT, exist_ok=True)
URL = os.environ.get('APP_URL', 'http://127.0.0.1:5198')
svg = lambda c: 'data:image/svg+xml;base64,' + base64.b64encode(f'<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400"><rect width="800" height="400" fill="{c}"/></svg>'.encode()).decode()
rests = [{'_id': f'r{i}', 'id': f'r{i}', 'name': f'Restoran {i}', 'isOpen': True, 'category': 'milliy', 'dishCategories': [], 'rating': 4.8, 'imageUrl': svg('#a63'), 'coverImage': svg('#a63')} for i in range(6)]
districts = [{'id': 'pop', 'uz': 'Pop tumani', 'uzc': 'Поп тумани', 'ru': 'Папский район', 'group': 'district'}]
def api(route):
    p = route.request.url.split('/api', 1)[1].split('?')[0]; body = {}
    if p == '/restaurants': body = rests
    elif p == '/dishes/all': body = {'items': [{'id': f'd{i}', '_id': f'd{i}', 'name': f'Taom {i}', 'price': 35000, 'oldPrice': 45000, 'restaurantId': f'r{i%6}', 'restaurantName': f'Restoran {i%6}', 'imageUrl': svg('#c84'), 'restaurant': rests[i % 6]} for i in range(8)], 'nextCursor': None}
    elif p == '/banners': body = [{'id': 'b1', 'imageUrl': svg('#1769c9')}]
    elif p == '/districts': body = {'districts': districts, 'boundaries': {'supported': ['pop'], 'autoDetect': {'enabled': False}}}
    elif p.startswith(('/dishes', '/ads')): body = []
    route.fulfill(json=body)
bad = 0
def check(n, c, e=''):
    global bad; print(('  ok ' if c else '  FAIL ') + n + ('' if c else f'  {e}')); bad += 0 if c else 1
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--no-sandbox'])
    for w, h, off in ((390, 844, 0), (390, 844, 91), (320, 640, 0), (430, 932, 47)):
        print(f'— {w}x{h}, tepa bo‘shliq {off}px')
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True, is_mobile=True)
        ctx.add_init_script("sessionStorage.setItem('lokmago_splash_seen','1');")
        ctx.route(lambda u: u.startswith(URL + '/api/'), api)
        ctx.route(lambda u: 'socket.io' in u or not u.startswith((URL, 'data:', 'blob:')), lambda r: r.abort())
        page = ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
        page.goto(URL + '/?app=1'); page.wait_for_selector('.home-section-header', timeout=30000); page.wait_for_timeout(2500)
        if off: page.evaluate(f"() => document.documentElement.style.setProperty('--tg-top-offset', '{off}px')"); page.wait_for_timeout(300)
        box = lambda s: page.evaluate("(s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return {x: r.x, y: r.y, w: r.width, h: r.height, b: r.bottom, r: r.right}; }", s)
        a = box('.home-header'); check('header ekran tepasidan boshlanadi', abs(a['y']) < 1, a)
        v = box('.home-header__addr-value'); check('manzil tepa bo‘shliqdan pastda', v['y'] >= off, v)
        chip = box('.home-header .dsel-chip'); lang = box('.home-header .lang-switch__trigger')
        check('Pop va til tugmasi bor, ekranga sig‘adi', chip and lang and lang['r'] <= w and chip['x'] >= v['x'] + 60, (chip, lang))
        check('gorizontal skroll yo‘q', page.evaluate('() => document.documentElement.scrollWidth') <= w)
        page.screenshot(path=f'{OUT}/hero-{w}-{off}.png')
        page.evaluate('() => scrollTo(0, 420)'); page.wait_for_timeout(400)
        a2 = box('.home-header'); check('skrolda header qotib turadi', abs(a2['y']) < 1 and abs(a2['h'] - a['h']) < 1, a2)
        css = page.evaluate("() => { const s = getComputedStyle(document.querySelector('.home-header'), '::before'); return [s.backdropFilter, s.backgroundColor, s.borderBottomLeftRadius]; }")
        check('blur, yarim shaffof fon, yumaloq burchak', css[0] == 'blur(6px) saturate(2) brightness(1.08) contrast(1.05)' and '0.34' in css[1] and css[2] == '28px', css)
        top = page.evaluate(f"() => !!document.elementFromPoint(12, {int(a['h']) - 12}).closest('.home-header')"); check('kontent header OSTIDAN o‘tadi', top)
        page.screenshot(path=f'{OUT}/hero-{w}-{off}-scroll.png')
        for sel in ('.home-header__addr', '.home-header .dsel-chip', '.home-header .lang-switch__trigger'):
            r = box(sel); st = lambda: page.evaluate("(s) => { const c = getComputedStyle(document.querySelector(s)); return c.transform + c.backgroundColor; }", sel)
            page.mouse.move(2, h - 2); before = st()
            page.mouse.move(r['x'] + r['w'] / 2, r['y'] + r['h'] / 2); page.mouse.down(); page.wait_for_timeout(250)
            pressed = st(); page.mouse.move(2, h - 2); page.mouse.up(); page.wait_for_timeout(200)
            check(f'bosilganda javob: {sel}', before != pressed, (before, pressed))
        page.locator('.home-header .lang-switch__trigger').tap(); page.wait_for_timeout(300)
        m = box('.lang-switch__menu'); check('til menyusi ochiladi va ko‘rinadi', m and m['r'] <= w and page.evaluate(f"() => !!document.elementFromPoint({m['x'] + 20}, {m['y'] + 15}).closest('.lang-switch__menu')"), m)
        page.locator('.home-header .lang-switch__trigger').tap(); page.wait_for_timeout(200)
        page.locator('.home-header .dsel-chip').tap(); page.wait_for_selector('.dsel-sheet', timeout=5000); page.wait_for_timeout(500)
        check('tuman oynasi header ustida', page.evaluate("() => !document.elementFromPoint(40, 20).closest('.home-header')"))
        check('JS xato yo‘q', not errs, errs[:3]); ctx.close()
    b.close()
print('Hammasi o‘tdi' if not bad else f'{bad} ta XATO'); sys.exit(1 if bad else 0)
