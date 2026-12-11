"""سيناريوهات «الخطوات الخاطئة» — كل واحد اختبار مستقل.
التشغيل: python3 tests/scenarios.py [BASE_URL]
يحتاج خادم الغرف المحلي (wrangler dev على 8787) لسيناريوهات الأونلاين.
"""
import asyncio, json, random, sys
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
ME = {'name': 'بابا', 'avatar': '🦁', 'age': 'big', 'fid': 'c'}
PLAYERS = [
    {'id': 'a', 'name': 'سارة', 'avatar': '🐰', 'age': 'small', 'stars': 0},
    {'id': 'b', 'name': 'خالد', 'avatar': '🦊', 'age': 'mid', 'stars': 0},
    {'id': 'c', 'name': 'بابا', 'avatar': '🦁', 'age': 'big', 'stars': 0},
]
results = []


def report(name, ok, detail=''):
    results.append((name, ok))
    print(('PASS ' if ok else 'FAIL ') + name + (' — ' + detail if detail else ''))


async def new_page(b, seed=True, server=None):
    ctx = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, service_workers='block')
    init = ''
    if seed:
        init += "if(!localStorage.getItem('lamma.me')){localStorage.setItem('lamma.me', %s); localStorage.setItem('lamma.players', %s);}" % (
            json.dumps(json.dumps(ME, ensure_ascii=False)), json.dumps(json.dumps(PLAYERS, ensure_ascii=False)))
    if server:
        init += "localStorage.setItem('lamma.server', %s);" % json.dumps(json.dumps(server))
    if init:
        await ctx.add_init_script('try{' + init + '}catch(e){}')
    pg = await ctx.new_page()
    pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    return pg


async def tap_center(pg, sel):
    box = await (await pg.query_selector(sel)).bounding_box()
    return box['x'] + box['width'] / 2, box['y'] + box['height'] / 2


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()

        # 1) ضغط مزدوج على «خبّيتها» في برّا السالفة لازم ما يكشف سرّ اللاعب اللي بعده
        pg = await new_page(b)
        await pg.goto(BASE + '#/play/outsider'); await pg.wait_for_timeout(300)
        await pg.click('.picker > .btn-primary'); await pg.click('.cat >> nth=1')
        await pg.wait_for_timeout(700); await pg.click('.pass .btn'); await pg.click('.secret'); await pg.wait_for_timeout(600)
        x, y = await tap_center(pg, '.secret-wrap .btn')
        await pg.mouse.click(x, y); await pg.mouse.click(x, y); await pg.wait_for_timeout(50)
        x2, y2 = await tap_center(pg, '.pass .btn')
        await pg.mouse.click(x2, y2); await pg.mouse.click(x2, y2); await pg.mouse.click(x2, y2)
        await pg.wait_for_timeout(700)
        flipped = await pg.evaluate("!!document.querySelector('.secret.flip')")
        report('outsider: triple tap on next player does not reveal their secret', not flipped and not pg.errs, str(pg.errs[:1]))

        # 2) ضغط مزدوج على «جاهز للسؤال» ما يختار جواب بالغلط
        pg = await new_page(b)
        await pg.goto(BASE + '#/play/quiz'); await pg.wait_for_timeout(300)
        await pg.click('.picker > .btn-primary'); await pg.click('.btn-primary')
        x, y = await tap_center(pg, '.pass .btn')
        await pg.mouse.click(x, y); await pg.mouse.click(x, y); await pg.mouse.click(x, y)
        await pg.wait_for_timeout(300)
        answered = await pg.evaluate("document.querySelectorAll('.q-opt.ok, .q-opt.no').length")
        report('quiz: repeated tap on ready does not pick an answer', answered == 0 and not pg.errs)

        # 3) زر الرجوع بعد الخروج من الغرفة ما يرجّعك للغرفة
        pg = await new_page(b)
        await pg.goto(BASE + '#/'); await pg.wait_for_timeout(300)
        await pg.goto(BASE + '#/room/' + str(random.randint(10000, 99999))); await pg.wait_for_timeout(1200)
        await pg.click('.bar .icon-btn'); await pg.click('.modal .btn-primary'); await pg.wait_for_timeout(400)
        await pg.go_back(); await pg.wait_for_timeout(600)
        h = await pg.evaluate('location.hash')
        report('room: back after leaving does not re-enter the room', not h.startswith('#/room/'), h)

        # 4) زر رجوع داخل لعبة ثم رجوع المتصفح ما يفتح اللعبة من جديد
        pg = await new_page(b)
        await pg.goto(BASE + '#/'); await pg.wait_for_timeout(300)
        await pg.click('a[href="#/play/xo"]'); await pg.wait_for_timeout(300)
        await pg.click('.bar .icon-btn'); await pg.wait_for_timeout(300)
        await pg.go_back(); await pg.wait_for_timeout(400)
        h = await pg.evaluate('location.hash')
        report('game: in-app back then browser back does not reopen the game', h != '#/play/xo', h)

        # 5) بيانات محفوظة تالفة
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block')
        await ctx.add_init_script("""try{ if(!sessionStorage.getItem('x')){ sessionStorage.setItem('x','1');
          localStorage.setItem('lamma.players','{bad json');
          localStorage.setItem('lamma.me','"just a string"');
          localStorage.setItem('lamma.family','12');
          localStorage.setItem('lamma.muted','"yes"');
          localStorage.setItem('lamma.best.simon','-5'); } }catch(e){}""")
        pg = await ctx.new_page(); pg.errs = []
        pg.on('pageerror', lambda e: pg.errs.append(str(e)))
        await pg.goto(BASE); await pg.wait_for_timeout(800)
        onboard = await pg.evaluate("!!document.querySelector('.ob-name')")
        fam = await pg.evaluate("localStorage.getItem('lamma.family')")
        report('corrupted storage: no errors, asks for name again, family code repaired', onboard and not pg.errs and fam != '12', f'onboard={onboard} fam={fam} errs={pg.errs[:1]}')

        # 6) روابط غلط
        pg = await new_page(b)
        bad = ['#/room/abc', '#/room/1', '#/play/nothing', '#/f/12', '#/family/x', '#/%%%', '#/play/']
        empty = []
        for hsh in bad:
            await pg.goto(BASE + hsh); await pg.wait_for_timeout(300)
            n = await pg.evaluate("document.getElementById('app').childElementCount")
            if not n: empty.append(hsh)
        report('bad links: no errors and never an empty screen', not pg.errs and not empty, f'empty={empty} errs={pg.errs[:1]}')

        # 7) الخادم واقف: الغرفة ما تعلق على «جاري الدخول»
        pg = await new_page(b, server='ws://127.0.0.1:9')
        await pg.goto(BASE + '#/room/' + str(random.randint(10000, 99999))); await pg.wait_for_timeout(9500)
        txt = await pg.evaluate("document.querySelector('.room-main').innerText")
        has_home = await pg.evaluate("!!document.querySelector('.room-main a[href=\"#/\"], .room-main button.btn')")
        report('server down: room shows a clear message and a way home', 'جاري الدخول' not in txt and has_home, txt[:80])

        # 8) ضغط مزدوج على «ابدأ» في الغرفة ما يبدأ اللعبة مرتين
        pg = await new_page(b)
        await pg.goto(BASE + '#/room/' + str(random.randint(10000, 99999))); await pg.wait_for_timeout(1200)
        await pg.evaluate("() => { const idx = L.online.order.indexOf('o-math'); document.querySelectorAll('.og')[idx].click(); }")
        await pg.evaluate("() => { window.__starts = 0; const o = L.online.games['o-math'].create; L.online.games['o-math'].create = function(){ window.__starts++; return o.apply(this, arguments); }; }")
        await pg.evaluate("() => { const b = document.querySelector('.og-opts .btn-primary'); b.click(); b.click(); b.click(); }")
        await pg.wait_for_timeout(500)
        starts = await pg.evaluate('window.__starts')
        report('room: triple tap on start creates the game once', starts == 1, f'starts={starts}')

        await b.close()
    bad = [n for n, ok in results if not ok]
    print(f'\n{len(results) - len(bad)}/{len(results)} passed')
    sys.exit(1 if bad else 0)

asyncio.run(main())
