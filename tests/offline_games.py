import asyncio, json, sys, random
from playwright.async_api import async_playwright
BASE='http://localhost:8765/'
SHOTS='/home/claude/shots/'
FAST = "(() => { const st = window.setTimeout; window.setTimeout = (fn, ms, ...a) => st(fn, Math.max(0,(ms||0)/(window.__speed||1)), ...a); })();"
PLAYERS = [{"id":"a","name":"سارة","avatar":"🐰","age":"small","stars":0},{"id":"b","name":"خالد","avatar":"🦊","age":"mid","stars":0},{"id":"c","name":"بابا","avatar":"🦁","age":"big","stars":0},{"id":"d","name":"ماما","avatar":"🦋","age":"big","stars":0}]
which = sys.argv[1:] or ['quiz','outsider','math','uno','jakaroo','xo','piano','draw','memory','balloons','simon','scramble']
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width':390,'height':844}, device_scale_factor=1, is_mobile=True, has_touch=True)
        await ctx.add_init_script(FAST)
        page = await ctx.new_page()
        errs=[]
        page.on('console', lambda m: errs.append(('console',m.type,m.text)) if m.type in ('error',) else None)
        page.on('pageerror', lambda e: errs.append(('pageerror',str(e))))
        await page.goto(BASE)
        await page.evaluate("p => { localStorage.setItem('lamma.players', JSON.stringify(p)); localStorage.setItem('lamma.me', JSON.stringify({name:'بابا',avatar:'🦁',age:'big',fid:'c'})); }", PLAYERS)
        async def go(g):
            await page.goto(BASE+'#/play/'+g); await page.wait_for_timeout(300)
        async def click(sel, i=0):
            ok = await page.evaluate("([s,i]) => { const e = document.querySelectorAll(s)[i]; if (!e) return false; e.click(); return true; }", [sel, i])
            if not ok: raise Exception('missing '+sel+' '+str(i))
            await page.wait_for_timeout(15)
        async def count(sel):
            return await page.evaluate("s => document.querySelectorAll(s).length", sel)
        if 'quiz' in which:
            await go('quiz')
            await page.screenshot(path=SHOTS+'q1.png')
            await click('.picker > .btn-primary')
            await page.wait_for_timeout(100)
            await click('.seg-opt')  # 3 questions
            await click('.btn-primary')
            for t in range(12):
                await page.wait_for_timeout(650); await click('.pass .btn')  # ready
                await page.wait_for_timeout(50)
                if t in (0,1,2): await page.screenshot(path=SHOTS+f'q_turn{t}.png')
                await page.wait_for_timeout(500); await click('.q-opt', random.randrange(await count('.q-opt')))
                if t==1: await page.screenshot(path=SHOTS+'q_answered.png')
                await click('.q-next')
            await page.wait_for_timeout(200)
            await page.screenshot(path=SHOTS+'q_end.png', full_page=True)
            print('quiz ok')
        if 'outsider' in which:
            await go('outsider')
            await click('.picker > .btn-primary')
            await page.screenshot(path=SHOTS+'o_cat.png')
            await click('.cat', 1)
            for i in range(4):
                await page.wait_for_timeout(650); await click('.pass .btn')
                await click('.secret')
                await page.wait_for_timeout(600)
                if i < 2: await page.screenshot(path=SHOTS+f'o_secret{i}.png')
                await page.wait_for_timeout(550); await click('.secret-wrap .btn')
            for i in range(4):
                if i==0: await page.screenshot(path=SHOTS+'o_ask.png')
                if i<3: await page.wait_for_timeout(400); await click('.ask .btn-primary')
            await click('.ask .btn-primary')  # vote
            for i in range(4):
                await page.wait_for_timeout(650); await click('.pass .btn')
                await page.wait_for_timeout(500); await click('.pick', random.randrange(3))
            await page.screenshot(path=SHOTS+'o_result.png', full_page=True)
            await click('.btn-primary')
            await page.wait_for_timeout(650); await click('.pass .btn')
            await page.wait_for_timeout(500); await click('.guess-grid .q-opt', 0)
            await page.wait_for_timeout(200)
            await page.screenshot(path=SHOTS+'o_end.png', full_page=True)
            print('outsider ok')
        if 'math' in which:
            await page.evaluate("window.__speed=1")
            await go('math')
            # deselect all but first
            for k in range(3):
                await click('.pick.on', 1)
            await click('.picker > .btn-primary')
            await page.wait_for_timeout(650); await click('.pass .btn')
            for i in range(6):
                await click('.m-opt', i%4); await page.wait_for_timeout(700)
            await page.screenshot(path=SHOTS+'m_run.png')
            print('math ok')
        if 'uno' in which:
            await page.evaluate("window.__speed=20")
            await go('uno')
            await page.screenshot(path=SHOTS+'u_setup.png')
            await click('.btn-primary')
            await page.wait_for_timeout(200)
            await page.screenshot(path=SHOTS+'u_start.png')
            steps=0; ended=False
            while steps < 600:
                steps+=1
                if await page.query_selector('.modal-title'):
                    t = await page.inner_text('.modal-title')
                    if 'اختر اللون' in t:
                        await click('.u-color', random.randrange(4)); continue
                    print('uno end:', t, 'steps', steps); ended=True
                    await page.screenshot(path=SHOTS+'u_end.png'); break
                if steps==8: await page.screenshot(path=SHOTS+'u_mid.png')
                if await count('.u-uno:not([disabled])') and random.random()<0.7: await click('.u-uno')
                if await count('.u-hand .ucard.can'):
                    await click('.u-hand .ucard.can'); await page.wait_for_timeout(30); continue
                if await count('.u-deck:not([disabled])'):
                    await click('.u-deck'); await page.wait_for_timeout(30); continue
                if await count('.u-controls .btn:not(.u-uno)'):
                    await click('.u-controls .btn:not(.u-uno)'); continue
                await page.wait_for_timeout(60)
            print('uno ended' if ended else 'uno NOT ended', steps)
        if 'jakaroo' in which:
            await page.evaluate("window.__speed=40")
            await go('jakaroo')
            await page.screenshot(path=SHOTS+'j_setup.png')
            await click('.seg-opt', 0)  # quick 2 marbles
            await click('.btn-primary')
            await page.wait_for_timeout(200)
            await page.screenshot(path=SHOTS+'j_start.png')
            steps=0; ended=False; shot=0
            while steps < 3000:
                steps+=1
                if await page.query_selector('.modal-title'):
                    t = await page.inner_text('.modal-title'); print('jk end:', t, 'steps', steps); ended=True
                    await page.screenshot(path=SHOTS+'j_end.png'); break
                nc = await count('.jk-hand .pc:not([disabled])')
                if not nc:
                    await page.wait_for_timeout(40); continue
                if await count('.jk-warn') and 'تحرقها' in (await page.inner_text('.jk-warn')):
                    await click('.jk-hand .pc:not([disabled])'); continue
                ng = await count('.jk-hand .pc:not([disabled]):not(.dim)')
                if not ng:
                    await page.wait_for_timeout(40); continue
                await click('.jk-hand .pc:not([disabled]):not(.dim)', random.randrange(ng))
                if shot < 2 and steps > 30:
                    await page.screenshot(path=SHOTS+f'j_sel{shot}.png'); shot+=1
                n1 = await count('.jk-acts .chip-btn:not(.ghost)')
                if n1:
                    await click('.jk-acts .chip-btn:not(.ghost)', random.randrange(n1))
                    n2 = await count('.jk-acts .chip-btn:not(.ghost)')
                    if n2 and await count('.jk-hand .pc.sel'):
                        await click('.jk-acts .chip-btn:not(.ghost)', random.randrange(n2))
            print('jk ended' if ended else 'jk NOT ended', steps)
        if 'xo' in which:
            await page.evaluate("window.__speed=1")
            await go('xo')
            await click('.xo-modes .seg-opt', 2)
            for g in range(3):
                for i in range(9):
                    nf = await count('.xo-cell:not([disabled])')
                    if not nf: break
                    await click('.xo-cell:not([disabled])', random.randrange(nf)); await page.wait_for_timeout(600)
                st = await page.inner_text('.xo-status'); print('xo:', st)
                if g==0: await page.screenshot(path=SHOTS+'x_end.png')
                if await count('.xo .btn-primary'): await click('.xo .btn-primary'); await page.wait_for_timeout(700)
        if 'piano' in which:
            await go('piano')
            await click('.p-songs .chip-btn', 1)
            for n in [0,0,4,4,5]:
                await click('.pkey', n)
            await page.screenshot(path=SHOTS+'p.png')
            print('piano', await page.inner_text('.p-info'))
        if 'draw' in which:
            await go('draw')
            await page.wait_for_timeout(300)
            box = await (await page.query_selector('.dcanvas')).bounding_box()
            await page.mouse.move(box['x']+40, box['y']+40); await page.mouse.down()
            for k in range(20): await page.mouse.move(box['x']+40+k*10, box['y']+40+k*6)
            await page.mouse.up()
            await click('.d-actions .btn')
            await click('.d-color', 3)
            await page.mouse.click(box['x']+box['width']/2, box['y']+box['height']/2+10)
            await page.wait_for_timeout(200)
            await page.screenshot(path=SHOTS+'d.png')
            print('draw ok')
        if 'memory' in which:
            await go('memory')
            await click('.mem-card',0); await click('.mem-card',1); await page.wait_for_timeout(100)
            await page.screenshot(path=SHOTS+'mem.png')
            print('memory ok')
        if 'balloons' in which:
            await page.evaluate("window.__speed=1")
            await go('balloons')
            await page.wait_for_timeout(3000)
            await page.screenshot(path=SHOTS+'b.png')
            print('balloons', await page.inner_text('.bl-prompt'))
        if 'simon' in which:
            await go('simon')
            await click('.si .btn-primary'); await page.wait_for_timeout(900)
            await page.screenshot(path=SHOTS+'s.png')
            print('simon', await page.inner_text('.si-status'))
        if 'scramble' in which:
            await go('scramble')
            await page.screenshot(path=SHOTS+'sc.png')
            await click('.scr .btn-ghost'); await click('.scr .btn-ghost')
            await page.screenshot(path=SHOTS+'sc2.png')
            print('scramble ok')
        print('errors:', errs[:20])
        await b.close()
asyncio.run(main())
