"""ضغط على اللعب أونلاين: ٢٠ جهاز في ٥ غرف (٤ في كل غرفة)، كل غرفة تلعب لعبة مختلفة،
مع إعادة تحميل عشوائية (انقطاع ورجوع) وخروج المضيف في منتصف اللعب.
نفحص: لا أخطاء في الصفحات، واللعب يكمل بعد خروج المضيف.
التشغيل: python3 tests/online_load.py [BASE_URL] [SERVER_WS]
"""
import asyncio, json, random, sys, time
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
SERVER = sys.argv[2] if len(sys.argv) > 2 else None
ROOMS = [('o-uno', [(0, 2)]), ('o-jakaroo', [(0, 0)]), ('o-outsider', []), ('o-quiz', [(0, 3)]), ('o-math', [])]
PER = 4
RUN = 75

AUTO = """() => {
  const q = (s) => document.querySelector(s), qa = (s) => [...document.querySelectorAll(s)];
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const click = (e) => { if (e) { e.click(); return true; } return false; };
  if (click(pick(qa('.modal .u-color')))) return 'color';
  if (q('.modal .btn-primary') && /يدعوك|ننهي/.test(q('.modal-title') ? q('.modal-title').textContent : '')) { return 'modal-skip'; }
  if (click(q('.secret:not(.flip)'))) return 'secret';
  if (q('.u-hand.my-turn')) {
    if (q('.u-uno:not([disabled])')) q('.u-uno').click();
    if (click(q('.u-hand .ucard.can'))) return 'uno-play';
    if (click(q('.u-deck:not([disabled])'))) return 'uno-draw';
    if (click(qa('.u-controls .btn').find((b) => !b.classList.contains('u-uno')))) return 'uno-pass';
  }
  const jkCards = qa('.jk-hand .pc:not([disabled])');
  if (jkCards.length) {
    const warn = q('.jk-warn');
    if (warn && /تحرق/.test(warn.textContent)) { jkCards[0].click(); return 'jk-burn'; }
    const chips = qa('.jk-acts .chip-btn:not(.ghost)');
    if (chips.length) { pick(chips).click(); return 'jk-act'; }
    const good = qa('.jk-hand .pc:not([disabled]):not(.dim)');
    if (good.length) { pick(good).click(); return 'jk-card'; }
  }
  if (click(pick(qa('.o-game .pick')))) return 'vote';
  if (click(pick(qa('.guess-grid .q-opt')))) return 'guess';
  if (click(pick(qa('.q-opt:not([disabled])')))) return 'answer';
  if (click(q('.ask .btn-primary'))) return 'ask';
  if (click(pick(qa('.m-opt:not([disabled])')))) return 'math';
  const again = qa('.o-game .btn-primary').find((b) => /جولة|سباق ثاني|السؤال|النتيجة|لعبة جديدة/.test(b.textContent));
  if (again && Math.random() < 0.5) { again.click(); return 'next'; }
  return 'idle';
}"""

STATE = """() => ({ app: document.getElementById('app') ? document.getElementById('app').childElementCount : 0,
  msg: (document.querySelector('.u-msg') || {}).textContent || '', k: (document.querySelector('.room-main') || {dataset:{}}).dataset.k || '',
  host: !!document.querySelector('.host-bar'), seq: (document.querySelector('.o-game') ? document.querySelector('.o-game').innerText.length : 0) })"""


async def main():
    t0 = time.time()
    errors, counts = [], {}
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--disable-gpu'])
        rooms = []
        for r, (gid, opts) in enumerate(ROOMS):
            code = str(random.randint(10000, 99999))
            pages = []
            for i in range(PER):
                ctx = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, service_workers='block')
                me = {'name': f'ل{r}{i}', 'avatar': '🦊🦁🐰🐼'[i % 4] if False else ['🦊', '🦁', '🐰', '🐼'][i], 'age': ['big', 'mid', 'small', 'mid'][i]}
                init = "localStorage.setItem('lamma.me', %s);" % json.dumps(json.dumps(me, ensure_ascii=False))
                if SERVER: init += "localStorage.setItem('lamma.server', %s);" % json.dumps(json.dumps(SERVER))
                await ctx.add_init_script('try{' + init + '}catch(e){}')
                pg = await ctx.new_page()
                pg.on('pageerror', lambda e, r=r, i=i: errors.append(f'room {r} p{i}: {e}'))
                await pg.goto(BASE + '#/room/' + code)
                pages.append(pg)
                await pg.wait_for_timeout(250 if i == 0 else 80)
            rooms.append({'gid': gid, 'opts': opts, 'code': code, 'pages': pages})
        await asyncio.sleep(2)
        for room in rooms:
            host = room['pages'][0]
            await host.evaluate("(g) => { const i = L.online.order.indexOf(g); document.querySelectorAll('.og')[i].click(); }", room['gid'])
            for (k, i) in room['opts']:
                await host.evaluate("([k,i]) => document.querySelectorAll('.og-opts > div:nth-child(' + (k+1) + ') .seg-opt')[i].click()", [k, i])
            await host.evaluate("() => document.querySelector('.og-opts .btn-primary').click()")
        await asyncio.sleep(1)

        host_left_at = t0 + 40
        left = False
        progress = {r: set() for r in range(len(rooms))}
        async def tick(pg):
            try:
                a = await pg.evaluate(AUTO)
                counts[a] = counts.get(a, 0) + 1
            except Exception:
                pass
        start = time.time()
        while time.time() - start < RUN:
            alive = [(r, pg) for r, room in enumerate(rooms) for pg in room['pages'] if not pg.is_closed()]
            await asyncio.gather(*[tick(pg) for _, pg in alive])
            if random.random() < 0.06:
                r, pg = random.choice(alive)
                if pg is not rooms[r]['pages'][0] or left:
                    try: await pg.reload(); counts['reload'] = counts.get('reload', 0) + 1
                    except Exception: pass
            if not left and time.time() - start > 40:
                for room in rooms:
                    await room['pages'][0].context.close()
                left = True
                counts['host-left'] = len(rooms)
            if left:
                for r, room in enumerate(rooms):
                    for pg in room['pages'][1:]:
                        try:
                            st = await pg.evaluate(STATE)
                            progress[r].add(st['msg'] + '|' + str(st['seq']))
                        except Exception:
                            pass
            await asyncio.sleep(0.25)

        summary = []
        for r, room in enumerate(rooms):
            sts = []
            for pg in room['pages'][1:]:
                try: sts.append(await pg.evaluate(STATE))
                except Exception as e: sts.append({'err': str(e)[:60]})
            hosts = sum(1 for s in sts if s.get('host'))
            empty = sum(1 for s in sts if s.get('app') == 0)
            summary.append((room['gid'], hosts, empty, len(progress[r])))
        await b.close()
    print('actions:', dict(sorted(counts.items(), key=lambda x: -x[1])))
    ok = True
    for gid, hosts, empty, prog in summary:
        good = hosts == 1 and empty == 0 and prog > 1
        ok = ok and good
        print(f"{'PASS' if good else 'FAIL'} {gid}: new host count={hosts}, empty screens={empty}, distinct states after host left={prog}")
    for e in errors[:10]:
        print('pageerror:', e)
    ok = ok and not errors
    print(f'\n{len(ROOMS) * PER} devices, {round(time.time() - t0)}s — {"OK" if ok else "FAILED"}')
    sys.exit(0 if ok else 1)

asyncio.run(main())
