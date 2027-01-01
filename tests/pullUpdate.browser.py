"""
Deploy taqlidi: eski build ochiq → saytda yangi build → pastga tortish → yangi versiya. Avval ikki build:
  VITE_API_URL=/api VERCEL_GIT_COMMIT_SHA=aaaaaaaaaaaa npx vite build --outDir /tmp/vA   (va bbbbbbbbbbbb → /tmp/vB)
  python3 tests/pullUpdate.browser.py /tmp/vA /tmp/vB [skrinshot papkasi]
"""
import sys, os, threading, time, io
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
A, B = sys.argv[1:3]; OUT = sys.argv[3] if len(sys.argv) > 3 else '/tmp/shot'
cur = {'dir': A, 'stale': None}
class H(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        p = path.split('?')[0].lstrip('/'); f = os.path.join(cur['dir'], p)
        return f if p and os.path.isfile(f) else os.path.join(cur['dir'], 'index.html')   # Vercel rewrite kabi
    def log_message(self, *a): pass
srv = ThreadingHTTPServer(('127.0.0.1', 5197), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = 'http://127.0.0.1:5197'; calls = {'rest': 0, 'feed': 0, 'menu': 0}; price = {'v': 30000}; fail = {'v': False}
rests = [{'_id': f'r{i}', 'id': f'r{i}', 'name': f'Restoran {i}', 'isOpen': True, 'category': 'milliy', 'dishCategories': [], 'rating': 4.8} for i in range(6)]
def api(route):
    u = route.request.url.split('/api', 1)[1]; p = u.split('?')[0]; body = {}
    if p == '/restaurants': calls['rest'] += 1; body = rests
    elif p == '/dishes/all':
        calls['feed'] += 1; d = 'discounted=1' in u
        body = {'items': [{'id': f'd{int(d)}{i}', '_id': f'd{int(d)}{i}', 'name': f'Taom {i}', 'price': price['v'], **({'oldPrice': 90000} if d else {}), 'restaurantId': f'r{i%6}', 'restaurantName': f'Restoran {i%6}', 'restaurant': rests[i % 6]} for i in range(8)], 'nextCursor': None}
    elif p.startswith(('/dishes', '/banners', '/ads')): body = []
    if fail['v'] and p == '/restaurants': return route.fulfill(status=500, json={})
    route.fulfill(json=body)
bad = 0
def check(n, c, e=''):
    global bad; print(('  ok ' if c else '  FAIL ') + n + ('' if c else f'  {e}')); bad += 0 if c else 1
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    ctx.add_init_script("sessionStorage.setItem('lokmago_splash_seen','1');")
    ctx.route(lambda u: u.startswith(URL + '/api/'), api)
    ctx.route(lambda u: 'socket.io' in u or not u.startswith((URL, 'data:', 'blob:')), lambda r: r.abort())
    page = ctx.new_page(); errs = []; loads = []; page.on('pageerror', lambda e: errs.append(str(e))); page.on('load', lambda: loads.append(1))
    page.goto(URL + '/?app=1'); page.wait_for_selector('.home-section-header', timeout=30000); page.wait_for_timeout(2500)
    cdp = ctx.new_cdp_session(page)
    def pull():
        y = page.evaluate("() => { const r = document.querySelector('.home-section-header').getBoundingClientRect(); return r.y + r.height / 2; }")
        t = lambda k, yy=0: cdp.send('Input.dispatchTouchEvent', {'type': k, 'touchPoints': [] if k == 'touchEnd' else [{'x': 195, 'y': yy}]})
        t('touchStart', y)
        for i in range(1, 13): t('touchMove', y + 190 * i / 12); page.wait_for_timeout(16)
        t('touchEnd')
    main = lambda: page.evaluate("() => new URL(document.querySelector('script[type=module][src]').src).pathname")
    gone = lambda: page.wait_for_selector('.ptr', state='detached', timeout=9000)
    a = main(); n = len(loads); c = dict(calls); price['v'] = 44000
    pull(); page.wait_for_selector('.ptr--success', timeout=9000)
    check('versiya o‘zgarmagan: server so‘rovlari ketdi', calls['rest'] == c['rest'] + 1 and calls['feed'] >= c['feed'] + 2, (c, calls))
    page.wait_for_timeout(300); check('serverdagi YANGI narx ekranda (44 000)', page.evaluate("() => document.querySelector('.home').innerText.replace(/\\s/g,' ').includes('44 000')"))
    gone(); check('yangi versiya yo‘q — sahifa qayta yuklanmaydi', len(loads) == n and main() == a)

    cur['dir'] = B; fail['v'] = True; pull(); page.wait_for_selector('.ptr--error', timeout=20000); check('server xatosida yangi versiya qo‘llanmaydi', len(loads) == n); fail['v'] = False; gone()
    page.evaluate("() => localStorage.setItem('sinov-savat', 'bor')")
    pull(); page.wait_for_selector('.ptr--updating', timeout=9000); page.wait_for_timeout(330); page.screenshot(path=f'{OUT}/upd-1.png')
    frames = []; t0 = time.time()
    while time.time() - t0 < 1.6:
        try: frames.append(page.screenshot(type='png'))
        except Exception: pass
    from PIL import Image
    white = [i for i, f in enumerate(frames) if min(Image.open(io.BytesIO(f)).convert('RGB').getpixel((195, 700))) > 245]
    check(f'qayta ochilishda oq chaqnash yo‘q ({len(frames)} kadr)', not white, white)
    for i in (0, len(frames)//3, 2*len(frames)//3): open(f'{OUT}/upd-f{i}.png', 'wb').write(frames[i])
    print('   kadrlar:', [0, len(frames)//3, 2*len(frames)//3])
    gone(); check('yangi versiya ishga tushdi, bir marta yuklandi', main() != a and len(loads) == n + 1, (a, main(), len(loads) - n))
    check('belgi va parda tozalandi, savat joyida', page.evaluate("() => !localStorage.getItem('lokma_just_updated_v1') && !document.getElementById('upd-boot') && localStorage.getItem('sinov-savat') === 'bor'"))
    check('bosh sahifa tepada', page.evaluate("() => location.pathname === '/' && scrollY === 0")); page.screenshot(path=f'{OUT}/upd-4.png')
    n = len(loads); pull(); page.wait_for_selector('.ptr--success', timeout=9000); gone(); check('keyingi tortishda qayta yuklash yo‘q', len(loads) == n)
    # CDN eski index berib tursa — cheksiz aylanmaydi
    page.evaluate("() => sessionStorage.setItem('lokma_web_update_tried_v1', '%s')" % a); cur['dir'] = A
    n = len(loads); pull(); page.wait_for_selector('.ptr--success', timeout=9000); gone(); check('urinilgan versiya qayta-qayta yuklanmaydi', len(loads) == n)
    check('JS xato yo‘q', not errs, errs[:3]); b.close()
print('Hammasi o‘tdi' if not bad else f'{bad} ta XATO'); sys.exit(1 if bad else 0)
