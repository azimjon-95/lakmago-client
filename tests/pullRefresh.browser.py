"""
Pastga tortib yangilash — haqiqiy Chrome'da haqiqiy touch hodisalari bilan (API soxta). Avval: npx vite --port 5198
  python3 tests/pullRefresh.browser.py [skrinshot papkasi]
"""
import sys, os, time, base64
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shot'; os.makedirs(OUT, exist_ok=True)
URL = os.environ.get('APP_URL', 'http://127.0.0.1:5198')
svg = lambda c: 'data:image/svg+xml;base64,' + base64.b64encode(f'<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400"><rect width="800" height="400" fill="{c}"/></svg>'.encode()).decode()
rests = [{'_id': f'r{i}', 'id': f'r{i}', 'name': f'Restoran {i}', 'isOpen': True, 'isActive': True, 'category': 'milliy', 'dishCategories': [], 'rating': 4.8, 'imageUrl': svg('#a63'), 'coverImage': svg('#a63')} for i in range(6)]
def dish(i, disc): return {'_id': f'd{disc}{i}', 'id': f'd{disc}{i}', 'name': f'Taom {i}', 'price': 30000, **({'oldPrice': 35000} if disc else {}), 'restaurantId': f'r{i%6}', 'restaurantName': f'Restoran {i%6}', 'imageUrl': svg('#c84'), 'isAvailable': True, 'restaurant': rests[i % 6]}
state = {'fail': False, 'calls': 0, 'delay': 0.5}
def api(route):
    u = route.request.url.split('/api', 1)[1]; p = u.split('?')[0]; body = {}
    if p == '/restaurants' or p.startswith('/dishes'):
        if p == '/restaurants': state['calls'] += 1
        if state['fail']: return route.fulfill(status=500, json={'error': 'x'})
    if p == '/restaurants': body = rests
    elif p == '/dishes/all':
        d = 'discounted=true' in u or 'discounted=1' in u
        body = {'dishes': [dish(i, int(d)) for i in range(8)], 'items': [dish(i, int(d)) for i in range(8)], 'nextCursor': None}
    elif p.startswith('/dishes'): body = [dish(i, 0) for i in range(4)]
    elif p == '/banners': body = [{'id': f'b{i}', 'imageUrl': svg(c)} for i, c in enumerate(['#222', '#511', '#153'])]
    elif p.startswith('/ads'): body = []
    route.fulfill(json=body)
failed = 0
def check(name, cond, extra=''):
    global failed
    print(('  ok ' if cond else '  FAIL ') + name + ('' if cond else f'  {extra}')); failed += 0 if cond else 1
RECTS = """() => [...document.querySelectorAll('#root *')].filter(e => !e.closest('.ptr') && !e.closest('[class*="banner"], .support-fab__ring')).map(e => { const r = e.getBoundingClientRect(); return [e.tagName + '.' + (e.getAttribute('class') || ''), Math.round(r.x*10)/10, Math.round(r.y*10)/10, Math.round(r.width*10)/10, Math.round(r.height*10)/10]; })"""
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
    ctx.add_init_script("""sessionStorage.setItem('lokmago_splash_seen','1'); window.__cls=0; window.__vib=[]; navigator.vibrate=(x)=>{window.__vib.push(x);return true;};
      new PerformanceObserver(l=>l.getEntries().forEach(e=>{if (e.sources.every(s=>/banner-slider/.test(s.node?.className||''))) return; window.__cls+=e.value; (window.__src=window.__src||[]).push(...e.sources.map(s=>[(s.node&&(s.node.className||s.node.nodeName)),e.value,JSON.stringify(s.previousRect),JSON.stringify(s.currentRect)]))})).observe({type:'layout-shift',buffered:true});""")
    ctx.route(lambda u: u.startswith(URL + '/api/'), api)
    ctx.route(lambda u: 'socket.io' in u or not u.startswith((URL, 'data:', 'blob:')), lambda r: r.abort())
    page = ctx.new_page(); errs = []; loads = []
    page.on('pageerror', lambda e: errs.append(str(e))); page.on('load', lambda: loads.append(1))
    page.goto(URL + '/?app=1'); page.wait_for_selector('.home-header', timeout=60000); page.wait_for_timeout(9000)
    page.screenshot(path=f'{OUT}/ptr-first.png')
    cdp = ctx.new_cdp_session(page)
    def touch(kind, x=0, y=0): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [] if kind in ('touchEnd', 'touchCancel') else [{'x': x, 'y': y}]})
    def pull(dist, x=195, y0=None, release=True, dx=0):
        y = y0 or Y
        touch('touchStart', x, y)
        for i in range(1, 13): touch('touchMove', x + dx * i / 12, y + dist * i / 12); page.wait_for_timeout(16)
        if release: touch('touchEnd')
    Y = page.evaluate("() => { const r = document.querySelector('.home-section-header').getBoundingClientRect(); return r.y + r.height / 2; }")
    ph = lambda: page.evaluate("() => document.querySelector('.ptr')?.dataset.phase || 'idle'")
    before = page.evaluate(RECTS); doc = page.evaluate('() => [scrollY, document.documentElement.scrollHeight]'); loads0 = len(loads)
    page.evaluate('() => { window.__cls = 0; window.__src = []; }'); calls = state['calls']
    same = lambda: page.evaluate(RECTS) == before
    page.screenshot(path=f'{OUT}/ptr-1-oldin.png')

    pull(45, release=False); check('tortishda overlay chiqadi (pulling)', ph() == 'pulling', ph()); check('tortish paytida hech narsa siljimadi', same())
    page.screenshot(path=f'{OUT}/ptr-pulling.png')
    touch('touchEnd'); page.wait_for_timeout(600)
    check('yetarli tortilmasa — yopiladi, so‘rov yo‘q', ph() == 'idle' and state['calls'] == calls)

    page.evaluate('() => { window.__vib = []; }')
    pull(190, release=False); check('chegarada «qo‘yib yuboring» (ready), so‘rov hali yo‘q', ph() == 'ready' and state['calls'] == calls, ph())
    check('ready: matn', 'qo‘yib yuboring' in page.locator('.ptr__text').inner_text()); check('ready: siljish yo‘q', same())
    check('yumshoq tebranish bor', len(page.evaluate('() => window.__vib')) >= 2, page.evaluate('() => window.__vib'))
    page.screenshot(path=f'{OUT}/ptr-ready.png')
    touch('touchEnd'); page.wait_for_timeout(520)
    check('qo‘yib yuborilganda refreshing + bitta so‘rov', ph() == 'refreshing' and state['calls'] == calls + 1, f"{ph()} {state['calls']-calls}")
    check('yangilanishda siljish yo‘q', same()); page.screenshot(path=f'{OUT}/ptr-2-paytida.png')
    top = page.evaluate("""() => { const o = document.querySelector('.ptr'); o.style.pointerEvents = 'auto'; const e = document.elementFromPoint(195, 60); o.style.pointerEvents = ''; return !!e.closest('.ptr') && o.parentElement === document.body && getComputedStyle(o).position === 'fixed'; }"""); check('overlay hamma narsadan ustda, body ichida, fixed', top)
    pull(190); check('takroriy tortish yangi so‘rov bermaydi', state['calls'] == calls + 1)
    page.wait_for_selector('.ptr--success', timeout=5000); page.wait_for_timeout(450); check('success: yashil check', page.locator('.ptr__check').count() == 1); page.screenshot(path=f'{OUT}/ptr-success.png')
    page.wait_for_selector('.ptr', state='detached', timeout=5000); page.wait_for_timeout(700)
    check('overlay DOM’dan to‘liq yo‘qoldi', ph() == 'idle'); page.screenshot(path=f'{OUT}/ptr-3-keyin.png')
    now = page.evaluate(RECTS); diff = [(a, c) for a, c in zip(before, now) if a != c][:3]
    check('tugagach koordinatalar aynan o‘sha', now == before, f'{len(before)}→{len(now)} {diff}')
    check('scroll va sahifa balandligi o‘zgarmadi', page.evaluate('() => [scrollY, document.documentElement.scrollHeight]') == doc)
    check('layout shift = 0 (banner karuselining o‘z avtoaylanishidan tashqari)', page.evaluate('() => window.__cls') == 0, page.evaluate('() => window.__src')); check('sahifa qayta yuklanmadi', len(loads) == loads0)

    x = page.evaluate("() => { const e = [...document.querySelectorAll('.app-shell *')].find(e => e.scrollWidth > e.clientWidth + 40 && /auto|scroll/.test(getComputedStyle(e).overflowX) && e.getBoundingClientRect().y < 700); e.id = 'car'; const r = e.getBoundingClientRect(); return r.y + r.height / 2; }")
    pull(4, x=300, y0=x, dx=-180); page.wait_for_timeout(400)
    check('gorizontal karusel ishlaydi, overlay chiqmaydi', ph() == 'idle' and page.evaluate("() => document.getElementById('car').scrollLeft") > 50)
    pull(-300, y0=600); page.wait_for_timeout(500); s = page.evaluate('() => scrollY'); check('oddiy scroll ishlaydi', s > 100, s)
    pull(60, y0=300); check('sahifa o‘rtasida overlay chiqmaydi', ph() == 'idle')
    page.evaluate('() => { scrollTo(0, 0); document.getElementById("car").scrollLeft = 0; }'); page.wait_for_timeout(500)

    state['fail'] = True; before = page.evaluate(RECTS); pull(190); page.wait_for_selector('.ptr--error', timeout=25000); page.wait_for_timeout(450)
    check('xato: qizil xabar + qayta urinish', page.locator('.ptr__retry').count() == 1); page.screenshot(path=f'{OUT}/ptr-xato.png')
    now = page.evaluate(RECTS); check('xatoda ham kontent joyida', now == before, f'{len(before)}→{len(now)}')
    state['fail'] = False; page.locator('.ptr__retry').tap(); page.wait_for_selector('.ptr--success', timeout=8000); check('qayta urinish ishlaydi', True)
    page.wait_for_selector('.ptr', state='detached', timeout=5000)
    ctx.set_offline(True); pull(190); page.wait_for_selector('.ptr--error', timeout=4000); check('internet yo‘q — darhol xato, qotib qolmaydi', True)
    page.wait_for_selector('.ptr', state='detached', timeout=9000); check('xato o‘zi yopiladi', True); ctx.set_offline(False)
    page.set_viewport_size({'width': 320, 'height': 640}); page.wait_for_timeout(300); pull(190, x=160, release=False); page.wait_for_timeout(100)
    w = page.evaluate("() => { const r = document.querySelector('.ptr__panel').getBoundingClientRect(); return r.left >= 0 && r.right <= 320; }"); check('320px: panel sig‘adi', w); touch('touchEnd')
    # iPhone (Dynamic Island 59px), mavsumdan tashqari oddiy fon
    page.wait_for_timeout(600); page.set_viewport_size({'width': 390, 'height': 844})
    page.evaluate("() => { document.documentElement.style.setProperty('--tg-top-offset', '59px'); document.querySelector('.home').classList.remove('home--newyear'); }"); page.wait_for_timeout(300)
    pull(190, release=False); page.wait_for_timeout(350)
    y = page.evaluate("() => document.querySelector('.ptr__bot img').getBoundingClientRect().y"); check('robot Dynamic Island ostida qolmaydi', y >= 50, y)
    page.screenshot(path=f'{OUT}/ptr-island.png'); touch('touchEnd'); page.wait_for_timeout(520)
    check('JS xato yo‘q', not errs, errs[:3]); b.close()
print('Hammasi o‘tdi' if not failed else f'{failed} ta XATO'); sys.exit(1 if failed else 0)
