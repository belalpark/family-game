"""اختبار عشوائي تحت الضغط: عدد من المستخدمين معًا، كل واحد يسوي خطوات سريعة وعشوائية
(ضغط، ضغط مزدوج، رجوع، إعادة تحميل، روابط غلط، كتابة، مرور وقت)، وبعد كل خطوة نفحص الثوابت:
لا أخطاء في الصفحة، البيانات المحفوظة صالحة، والشاشة مو فاضية.
التشغيل: python3 tests/monkey.py [BASE_URL] [USERS] [STEPS]
"""
import asyncio, json, random, sys, time
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
USERS = int(sys.argv[2]) if len(sys.argv) > 2 else 20
STEPS = int(sys.argv[3]) if len(sys.argv) > 3 else 100
GAMES = ['quiz', 'outsider', 'math', 'uno', 'jakaroo', 'xo', 'piano', 'draw', 'memory', 'balloons', 'simon', 'scramble']
COUNTS = {}
SHARED_ROOMS = [str(random.randint(10000, 99999)) for _ in range(3)]
FAMILY = str(random.randint(100000, 999999))

CHECK = """() => {
  const out = { empty: document.getElementById('app').childElementCount === 0, bad: [] };
  const get = (k) => { const v = localStorage.getItem('lamma.' + k); if (v === null) return undefined; try { return JSON.parse(v); } catch (e) { out.bad.push(k + ':json'); return undefined; } };
  const ps = get('players');
  if (ps !== undefined && !Array.isArray(ps)) out.bad.push('players:type');
  if (Array.isArray(ps)) { const ids = new Set(); ps.forEach((p) => { if (!p || !p.id || !p.name || !['small','mid','big'].includes(p.age) || ids.has(p.id) || !(p.stars >= 0)) out.bad.push('player:' + JSON.stringify(p)); ids.add(p && p.id); }); }
  const me = get('me');
  if (me !== undefined && me !== null && !(me.name && ['small','mid','big'].includes(me.age))) out.bad.push('me');
  const fam = get('family');
  if (fam !== undefined && !/^\\d{6}$/.test(String(fam))) out.bad.push('family:' + fam);
  Object.keys(localStorage).filter((k) => k.startsWith('lamma.best.')).forEach((k) => { const v = JSON.parse(localStorage.getItem(k)); if (!(v >= 0)) out.bad.push(k); });
  return out;
}"""

PICK = """(dbl) => {
  const els = [...document.querySelectorAll('#app button, #app a[href], #layer button, #app .pkey, #app .balloon, #app .si-pad')]
    .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.disabled; });
  if (!els.length) return null;
  const e = els[Math.floor(Math.random() * els.length)];
  const r = e.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, h: window.innerHeight };
}"""


async def user(b, n, stats):
    ctx = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, service_workers='block')
    if n % 2 == 0:
        me = {'name': 'لاعب' + str(n), 'avatar': '🦁', 'age': random.choice(['small', 'mid', 'big']), 'fid': 'p' + str(n)}
        players = [{'id': 'p' + str(n), 'name': me['name'], 'avatar': '🦁', 'age': me['age'], 'stars': 0},
                   {'id': 'q' + str(n), 'name': 'أخوه' + str(n), 'avatar': '🐰', 'age': 'small', 'stars': 0},
                   {'id': 'r' + str(n), 'name': 'أخته' + str(n), 'avatar': '🦊', 'age': 'mid', 'stars': 0}]
        await ctx.add_init_script("try{ if(!localStorage.getItem('lamma.me')){ localStorage.setItem('lamma.me', %s); localStorage.setItem('lamma.players', %s); localStorage.setItem('lamma.family', %s);} }catch(e){}" % (
            json.dumps(json.dumps(me, ensure_ascii=False)), json.dumps(json.dumps(players, ensure_ascii=False)), json.dumps(json.dumps(FAMILY))))
    pg = await ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.dismiss()))
    await pg.goto(BASE + ('#/f/' + FAMILY if n % 2 else ''))
    await pg.wait_for_timeout(500)
    fails = []
    for step in range(STEPS):
        r = random.random()
        what = ''
        try:
            if r < 0.50:
                pos = await pg.evaluate(PICK, False)
                if pos:
                    if random.random() < 0.25:
                        await pg.mouse.click(pos['x'], pos['y']); await pg.mouse.click(pos['x'], pos['y']); what = 'double-click'
                    else:
                        await pg.mouse.click(pos['x'], pos['y']); what = 'click'
            elif r < 0.62:
                hsh = random.choice(['#/', '#/play/' + random.choice(GAMES), '#/play/' + random.choice(GAMES), '#/family', '#/online', '#/me',
                                     '#/room/' + random.choice(SHARED_ROOMS), '#/room/' + str(random.randint(10000, 99999)),
                                     '#/f/' + FAMILY, '#/room/abc', '#/play/zzz', '#/%E2%9C%93', '#/f/1'])
                await pg.evaluate('h => { location.hash = h; }', hsh); what = 'goto ' + hsh
            elif r < 0.70:
                await pg.go_back(timeout=3000); what = 'back'
            elif r < 0.74:
                await pg.reload(); what = 'reload'
            elif r < 0.84:
                inputs = await pg.query_selector_all('#app input[type=text]:visible')
                if inputs:
                    await random.choice(inputs).fill(random.choice(['', 'سارة', 'x' * 40, '<b>هلا</b>', '١٢٣٤٥', '   ', '😀😀'])); what = 'type'
                    if random.random() < 0.5: await pg.keyboard.press('Enter')
            elif r < 0.88:
                for _ in range(random.randint(3, 8)):
                    await pg.mouse.wheel(0, random.choice([-400, 400])); what = 'scroll'
            else:
                await pg.wait_for_timeout(random.randint(200, 1500)); what = 'wait'
            k = what.split(' ')[0] or 'none'; COUNTS[k] = COUNTS.get(k, 0) + 1
            await pg.wait_for_timeout(random.randint(30, 160))
            if not pg.url.startswith(BASE.split('#')[0]):
                await pg.goto(BASE); await pg.wait_for_timeout(300)   # رجع لورا أول صفحة: المستخدم يفتح التطبيق من جديد
            st = await pg.evaluate(CHECK)
            if errs:
                fails.append(f'step {step} after {what}: pageerror {errs[-1][:160]}'); errs.clear()
            if st['bad']:
                fails.append(f'step {step} after {what}: bad state {st["bad"][:3]}')
            if st['empty']:
                await pg.wait_for_timeout(400)
                st = await pg.evaluate(CHECK)
                if st['empty']:
                    fails.append(f'step {step} after {what}: empty screen at {await pg.evaluate("location.hash")}')
        except Exception as e:
            msg = str(e).split('\n')[0]
            if 'Target closed' in msg or 'Execution context was destroyed' in msg or 'navigation' in msg.lower():
                continue
            fails.append(f'step {step} after {what}: {msg[:160]}')
    stats[n] = fails
    await ctx.close()


async def main():
    t0 = time.time()
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--disable-gpu'])
        stats = {}
        await asyncio.gather(*[user(b, n, stats) for n in range(USERS)])
        await b.close()
    total = sum(len(v) for v in stats.values())
    for n, f in sorted(stats.items()):
        for line in f[:4]:
            print(f'user {n}: {line}')
    print('actions:', dict(sorted(COUNTS.items(), key=lambda x: -x[1])))
    print(f'\n{USERS} users × {STEPS} steps in {round(time.time() - t0)}s — {total} invariant failures')
    sys.exit(1 if total else 0)

asyncio.run(main())
