"""python3 tools/smoke.py [folder for screenshots]
Taps through the app like a person, on phones and an iPad, light and dark, with made-up spending. Needs playwright and Chrome."""
import asyncio, sys, json, os, random, functools, threading, http.server, datetime as dt
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/spent-shots'; os.makedirs(OUT, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/'; NOW = dt.datetime(2026, 12, 24, 9, 0)
PART = [x for x in os.environ.get('ONLY', '').split(',') if x]  # ONLY=phone,ipad runs just those, so parts can run side by side
def seed():
    random.seed(4); cats = [('c1','Eating out',34,9),('c2','Groceries',22,6),('c3','Home',13,1),('c4','Fun',10,3),('c5','Transport',7,12),('c6','Clothes',6,1),('c7','Health',5,1),('other','Other',2,2)]; it = []
    for m in range(1, 13):
        for i, (c, _, sh, n) in enumerate(cats):
            for _k in range(n): it.append(dict(id=f'i{len(it)}', cat=c, c=int(sh*11000/n*random.uniform(.4, 1.6)), d=f'2026-{m:02d}-{random.randint(1, 24 if m == 12 else 28):02d}', n=random.choice(['', 'Lunch', 'Something with quite a long name']), t=len(it)))
    return json.dumps(dict(v=1, cats=[dict(id=c, name=n, colour=i) for i, (c, n, _, _) in enumerate(cats)], items=it, limit=1200000))
FIT = """()=>{const o=[],a=document.getElementById('app').getBoundingClientRect();
 for(const e of document.querySelectorAll('#app button,#app h1,#app .big,#app label,#app .tile b,#app .tile strong')){if(e.closest('.sr'))continue;const r=e.getBoundingClientRect(),n=(e.className||e.tagName)+':'+e.textContent.trim().slice(0,20);
  if(!r.width)continue;if(r.left<a.left-1||r.right>a.right+1)o.push('off side '+n);if(!e.closest('.scroll,.rows,.legend')&&(r.bottom>a.bottom+1||r.top<a.top-1))o.push('off end '+n);
  if(e.scrollWidth>e.clientWidth+2&&!e.matches('h1,b,strong,.both button'))o.push('cut '+n)}
 for(const t of document.querySelectorAll('.tile')){const r=t.getBoundingClientRect();for(const e of t.querySelectorAll('b,strong,.mini')){const q=document.createRange();q.selectNodeContents(e);const b=q.getBoundingClientRect();if(b.right>r.right+1||b.bottom>r.bottom+2)o.push('spills '+e.textContent)}}
 for(const e of document.querySelectorAll('html,body,body *'))if(getComputedStyle(e).touchAction==='auto')o.push('double tap zooms '+e.tagName+' '+e.className);
 return o}"""
async def main():
    bad = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        for name, w, h, dark in [('phone', 390, 760, 0), ('phone-dark', 390, 760, 1), ('small', 320, 548, 0), ('ipad', 820, 1180, 0), ('ipad-side', 1180, 820, 0), ('ipad-side-dark', 1024, 768, 1), ('ipad-mini', 744, 1133, 0), ('ipad-mini-side', 1133, 744, 0), ('ipad-big-side', 1366, 1024, 0)]:
            if PART and name not in PART: continue
            c = await b.new_context(viewport=dict(width=w, height=h), has_touch=True, is_mobile=True, color_scheme='dark' if dark else 'light', service_workers='block', device_scale_factor=2, timezone_id='Asia/Hong_Kong')
            g = await c.new_page(); g.on('pageerror', lambda e: bad.append(f'{name} error {e}')); g.on('console', lambda m: bad.append(f'{name} {m.text}') if m.type == 'error' else None); await g.clock.set_fixed_time(NOW)
            step = 0
            async def snap(label):
                nonlocal step
                step += 1; await g.wait_for_timeout(420); f = await g.evaluate(FIT); bad.extend(f'{name}/{label}: {x}' for x in f); await g.screenshot(path=f'{OUT}/{name}-{step:02d}-{label}.png')
            tap = lambda s: g.locator(s).first.click()
            store = lambda: g.evaluate("JSON.parse(localStorage.getItem('spent-v1'))")
            def want(ok, what): (None if ok else bad.append(f'{name}: {what}'))
            await g.goto(URL); await snap('empty')
            # the first purchase, with a note, then undo and add again
            async def add(cat, keys, note=''):
                await tap('.add'); await tap(f'.row:has-text("{cat}")')
                for k in keys: await tap(f'[data-k="{k}"]')
                if note: await g.fill('.note', note)
            await tap('.add'); await snap('choose'); await tap('.row:has-text("Fun")'); await snap('amount-empty'); await tap('.save'); want('Type an amount' in await g.inner_text('#say'), 'no message for an empty amount')
            for k in '88.5': await tap(f'[data-k="{k}"]')
            await g.fill('.note', 'Cinema <b>'); await snap('amount'); await tap('.save'); await snap('one'); want((await store())['items'][0]['c'] == 8850, 'wrong amount saved'); want(await g.inner_text('.head .big') == '88.50 HKD', 'wrong total')
            await tap('#say button'); await g.wait_for_timeout(100); want(not (await store())['items'], 'undo failed')
            await add('Fun', '88.5', 'Cinema'); await tap('.save'); await g.wait_for_timeout(200); await tap('.tile'); await snap('one-cat'); await tap('.item'); await g.wait_for_timeout(200); await tap('[data-k="del"]'); await tap('[data-k="del"]'); await tap('.back .under'); await tap('.row:has-text("Health")'); await g.fill('input[type=date]', '2026-11-30'); await snap('edit'); await tap('.save'); await g.wait_for_timeout(300)
            i = (await store())['items'][0]; want((i['c'], i['cat'], i['d']) == (8800, 'c7', '2026-11-30'), f'edit saved {i}'); want(await g.evaluate('history.state.v') in ('cat', 'month'), 'edit went somewhere odd')
            # a full year
            await g.evaluate('s=>localStorage.setItem("spent-v1",s)', seed()); await g.goto(URL); await snap('month')
            want(await g.locator('.tile').count() == 8, 'blocks missing'); await tap('.tile'); await snap('cat'); await g.go_back(); await g.wait_for_timeout(200); want(await g.evaluate('history.state.v') == 'month', 'back from category')
            await tap('[data-by="-1"]'); await snap('november'); want('November' in await g.inner_text('h1'), 'month step'); await tap('.nav [data-a=month]')
            await tap('.nav [data-a=year]'); await snap('year'); await tap('.strip [aria-label=Fun]'); await g.wait_for_timeout(400); want(await g.evaluate("(b=>new Set(b.map(e=>e.getBoundingClientRect().height)).size==1&&b.every(e=>{const s=e.firstChild;return s.scrollWidth<=s.clientWidth+1&&s.offsetWidth<=e.offsetWidth-6}))([...document.querySelectorAll('.strip button')])"), 'names fit and the chosen colour is as tall as the rest'); want(await g.evaluate("(()=>{const r=[...document.querySelectorAll('.bars b')].map(e=>{const q=document.createRange();q.selectNodeContents(e);return q.getBoundingClientRect()}).filter(x=>x.width);return r.length>0&&r.every((x,i)=>!i||x.left>=r[i-1].right-.5||x.top>=r[i-1].bottom||x.bottom<=r[i-1].top)})()") and await g.locator('.facts div').count() == 3, 'amounts on the bars and three facts'); await tap('[data-a=bar][data-i="7"]'); await snap('year-fun'); await tap('[data-a=openmonth]'); await g.wait_for_timeout(150); want('August' in await g.inner_text('h1'), 'open month'); await tap('.nav [data-a=month]')
            await tap('[data-a=set]'); await snap('settings'); await g.fill('[data-f=limit]', '8000'); await g.keyboard.press('Enter'); await g.wait_for_timeout(80); want((await store())['limit'] == 800000, 'limit')
            await tap('[data-a=kind]:not([data-id])'); await g.fill('.note', 'Pets'); want(await g.locator('.swatches button').count() == 4, 'taken colours are hidden'); await tap('[aria-label=Lime]'); await snap('new-category'); await tap('.save'); await g.wait_for_timeout(250); want([x['name'] for x in (await store())['cats']][-2:] == ['Pets', 'Other'], 'new category')
            await tap('[data-a=kind][data-id=c6]'); want(await g.locator('.swatches button').count() == 4 and await g.locator('.swatches [aria-pressed=true]').count() == 1, 'its own colour and the free ones'); await tap('.del'); await tap('.del'); await g.wait_for_timeout(250); s = await store(); want(len(s['cats']) == 8 and not [x for x in s['items'] if x['cat'] == 'c6'] and len(s['items']) == 420, 'delete category moved its purchases')
            await tap('#say button'); await g.wait_for_timeout(100); want([x for x in (await store())['items'] if x['cat'] == 'c6'], 'undo delete category')
            await g.locator('input[type=file]').set_input_files({'name': 'x.json', 'mimeType': 'application/json', 'buffer': b'{"nope":1}'}); await g.wait_for_timeout(150); want('isn’t a copy' in await g.inner_text('#say') and len((await store())['items']) == 420, 'bad file refused')
            await g.locator('input[type=file]').set_input_files({'name': 'x.json', 'mimeType': 'application/json', 'buffer': json.dumps(dict(json.loads(seed()), items=json.loads(seed())['items'][:3])).encode()}); await g.wait_for_timeout(150); want(len((await store())['items']) == 3, 'opened copy'); await tap('#say button'); await g.wait_for_timeout(100); want(len((await store())['items']) == 420, 'undo copy')
            i = json.loads(seed())['items'][0]; pets = dict(v=1, cats=[*json.loads(seed())['cats'], dict(id='pets', name='Dog', colour=9)], move=[{'id': i['id'], 'from': i['cat'], 'to': 'pets'}])
            await g.locator('input[type=file]').set_input_files({'name': 'x.json', 'mimeType': 'application/json', 'buffer': json.dumps(pets).encode()}); await g.wait_for_timeout(150); s = await store(); want(len(s['items']) == 420 and [x['id'] for x in s['items'] if x['cat'] == 'pets'] == [i['id']] and 'Moved 1 purchase' in await g.inner_text('#say'), 'sorted from a file'); await tap('#say button'); await g.wait_for_timeout(100); want(not [x for x in (await store())['items'] if x['cat'] == 'pets'], 'undo sorting')
            await tap('[data-a=back]'); await snap('over-limit')
            await tap('[data-a=set]'); await tap('[data-a=shown]'); await tap('[data-a=currency]'); await tap('[data-a=back]'); await g.wait_for_timeout(150); await tap('[data-a=back]'); await g.wait_for_timeout(150); await snap('no-currency'); want('HKD' not in await g.inner_text('.head'), 'currency off'); await tap('[data-a=set]'); await tap('[data-a=shown]'); await tap('[data-a=currency]'); await tap('[data-a=back]'); await g.wait_for_timeout(150); await tap('[data-a=back]'); await g.wait_for_timeout(150)
            # swiping between months, in blocks and in the list
            cdp = await c.new_cdp_session(g)
            async def swipe(x, y, dx, dy=0, shot=''):
                await cdp.send('Input.dispatchTouchEvent', dict(type='touchStart', touchPoints=[dict(x=x, y=y)]))
                for i in range(1, 9): await cdp.send('Input.dispatchTouchEvent', dict(type='touchMove', touchPoints=[dict(x=x + dx * i / 8, y=y + dy * i / 8)]))
                if shot:
                    q = await g.evaluate("['.beside','.moving'].map(s=>document.querySelector(s).getBoundingClientRect()).map(r=>[r.left,r.right,r.top,r.bottom])"); want(abs(q[1][0] - q[0][1] - 3) < 1.5 and abs(q[0][2] - q[1][2]) < 1 and abs(q[0][3] - q[1][3]) < 1, f'months side by side {q}'); await g.screenshot(path=f'{OUT}/{name}-{shot}.png')
                await cdp.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))
                if shot:
                    await g.wait_for_timeout(60); q = await g.evaluate("['.beside','.moving:not(.beside)'].map(s=>document.querySelector(s)?.getBoundingClientRect()).map(r=>r&&[r.left,r.right,r.top,r.bottom])"); want(not all(q) or (abs(q[0][0] - q[1][1] - 3) < 1.5 and abs(q[0][2] - q[1][2]) < 1.5 and abs(q[0][3] - q[1][3]) < 1.5), f'still side by side after letting go {q}'); await g.screenshot(path=f'{OUT}/{name}-{shot}-after.png')
                await g.wait_for_timeout(450)
            title = lambda: g.inner_text('h1'); mid = w * .6; low = h * .6
            # two quick swipes in a row, the second before the first has settled
            async def flick(x, dx, wait):
                await cdp.send('Input.dispatchTouchEvent', dict(type='touchStart', touchPoints=[dict(x=x, y=low)]))
                for i in range(1, 6): await cdp.send('Input.dispatchTouchEvent', dict(type='touchMove', touchPoints=[dict(x=x + dx * i / 5, y=low)]))
                await cdp.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[])); await g.wait_for_timeout(wait)
            await flick(mid, w * .25, 60); await flick(mid, w * .25, 700); want('October' in await title(), 'two quick swipes: ' + await title()); want(await g.locator('.beside,.moving').count() == 0 and await g.evaluate("!document.querySelector('.map').style.transform"), 'settled'); await snap('settled')
            one = await g.evaluate("document.querySelector('.map').innerHTML"); await flick(mid, -w * .25, 60); await flick(mid, w * .25, 700); want('October' in await title() and one == await g.evaluate("document.querySelector('.map').innerHTML"), 'there and back'); await tap('.nav [data-a=month]')
            # the swipe with pictures goes further, so it still counts when a slow screenshot holds it in place
            for look in ('blocks', 'list'):
                await swipe(mid, low, w * .37, shot='swipe-' + look); want('November' in await title(), look + ' swipe back a month: ' + await title()); want(await g.locator('.beside').count() == 0, 'old month left behind')
                await swipe(mid, low, w * .3); want('October' in await title(), look + ' swipe again'); await swipe(mid, low, -w * .3); await swipe(mid, low, -w * .3); want('December' in await title(), look + ' swipe forward')
                await swipe(mid, low, -w * .3); want('December' in await title(), look + ' nothing after this month'); await swipe(mid, low, 14); want('December' in await title(), look + ' a small nudge')
                await swipe(8, low, w * .4); want('December' in await title(), look + ' the edge belongs to the phone'); await swipe(mid, low, 12, -h * .3); want('December' in await title() and await g.evaluate('history.state.v') == 'month', look + ' scrolling is not swiping')
                if look == 'list': want(await g.evaluate("document.querySelector('.ledger').scrollTop") > 50, 'the list still scrolls')
                await g.wait_for_timeout(1500); await g.locator('.tile, .buy').first.tap(); await g.wait_for_timeout(400); want(await g.evaluate('history.state.v') in ('cat', 'amt'), look + ' tapping still works'); await g.go_back(); await g.wait_for_timeout(200); await tap('[data-a=monthview]'); await g.wait_for_timeout(100)
            # changing the category of several at once, from the list and from a category
            await tap('[data-a=monthview]'); before = {x['id']: x['cat'] for x in (await store())['items']}; r = "(()=>{const r=document.querySelector('[data-a=select]').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})()"; await g.evaluate("document.querySelector('.ledger').scrollTop=600"); want(await g.evaluate(r), 'Select in reach when scrolled'); await g.evaluate("document.querySelector('.ledger').scrollTop=0"); await tap('[data-a=select]'); await snap('select'); want(await g.locator('.picks .add').is_disabled(), 'nothing picked yet')
            for i in (0, 2, 5): await g.locator('.buy').nth(i).click()
            ids = await g.evaluate("[...document.querySelectorAll('.buy[aria-pressed=true]')].map(e=>e.dataset.id)"); want(len(ids) == 3, 'three picked'); await g.locator('.buy').nth(5).click(); await g.locator('.buy').nth(5).click(); await snap('selected'); await swipe(mid, low, w * .3); want('December' in await title() and await g.locator('.buy[aria-pressed=true]').count() == 3, 'swiping keeps what is picked')
            await tap('.picks .add'); await snap('move'); await tap('[data-a=back]'); await g.wait_for_timeout(200); want(await g.locator('.buy[aria-pressed=true]').count() == 3, 'closing keeps what is picked'); await tap('.picks .add'); await tap('.row:has-text("Fun")'); await g.wait_for_timeout(250); await snap('moved')
            now = {x['id']: x['cat'] for x in (await store())['items']}; want(now == {**before, **{i: 'c4' for i in ids}} and await g.locator('.picks').count() == 0, 'changed only the picked ones'); await tap('#say button'); await g.wait_for_timeout(100); want({x['id']: x['cat'] for x in (await store())['items']} == before, 'undo several'); await tap('[data-a=monthview]')
            await tap('.tile'); await g.wait_for_timeout(400); await g.evaluate("document.querySelector('.scroll').scrollTop=9999"); await g.wait_for_timeout(50); want(await g.evaluate(r), 'Select in reach on a category'); await snap('cat-scrolled'); await tap('[data-a=select]'); await tap('[data-a=pickall]'); await snap('select-all'); n = await g.locator('.item').count(); want(await g.locator('.item[aria-pressed=true]').count() == n, 'select all'); await tap('.picks .add'); await tap('.row:has-text("Groceries")'); await g.wait_for_timeout(250); want(await g.locator('.item').count() == 0, 'all moved out'); await tap('#say button'); await g.wait_for_timeout(100); want(await g.locator('.item').count() == n, 'undo all'); await tap('[data-a=select]'); await tap('[data-a=unselect]'); want(await g.locator('.tick').count() == 0, 'cancel'); await tap('[data-a=back]'); await g.wait_for_timeout(200)
            # tapping fast: every key counts, and a double tap on empty space is stopped
            await tap('.add'); await tap('.row'); await g.wait_for_timeout(450); await g.evaluate("window.Z=[];addEventListener('touchend',e=>Z.push(e.defaultPrevented))"); q = await g.locator('[data-k="1"]').bounding_box(); e = await g.locator('.amt').bounding_box()
            for p in (q, q, q, q, e, e):
                at = [dict(x=p['x'] + p['width'] / 2, y=p['y'] + p['height'] / 2)]; await cdp.send('Input.dispatchTouchEvent', dict(type='touchStart', touchPoints=at)); await cdp.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))
            await g.wait_for_timeout(100); want(await g.inner_text('.amt') == '1,111', 'fast keys: ' + await g.inner_text('.amt')); want(await g.evaluate('Z') == [False] * 5 + [True], f"double tap stopped {await g.evaluate('Z')}"); await g.go_back(); await g.wait_for_timeout(200)
            # the total in other currencies, four at most
            await tap('[data-a=set]'); await tap('[data-a=shown]')
            for x in ('USD', 'JPY', 'CNY', 'GBP', 'EUR'): await tap(f'[data-a=showin][data-k={x}]')
            want('4 already' in await g.inner_text('#say'), 'a fifth currency'); await snap('shown'); await tap('[data-a=back]'); await g.wait_for_timeout(150); want('HKD, USD, JPY, CNY, GBP' in await g.inner_text('.set'), 'currencies named'); await tap('[data-a=back]'); await snap('also'); n = int((await g.inner_text('.head .big')).split()[0].replace(',', '')); q = (await g.inner_text('.also span')).split(); want(q[1] == 'USD' and abs(int(q[0].replace(',', '')) - n / 7.8371) < 2, f'converted {q}'); await tap('[data-by="-1"]'); want(await g.locator('.also span').count() == 4, 'other months too'); await tap('.nav [data-a=month]')
            await g.evaluate("localStorage.removeItem('spent-also')"); await g.reload(); want(await g.locator('.also').count() == 0, 'no other currencies')
            # every purchase in the month, and back to the same place after changing one
            await tap('[data-a=monthview]'); await snap('list'); d = [x for x in (await store())['items'] if x['d'][:7] == '2026-12']; want(await g.locator('.buy').count() == len(d), 'list is missing some'); await g.evaluate("document.querySelector('.ledger').scrollTop=400"); await g.evaluate("document.querySelectorAll('.buy')[12].click()"); await g.fill('.note', 'From the list'); await tap('.save'); await g.wait_for_timeout(250)
            want(await g.locator('.buy:has-text("From the list")').count() == 1 and await g.evaluate("document.querySelector('.ledger').scrollTop") == 400, 'back in the list'); await g.reload(); want(await g.locator('.ledger').count() == 1, 'list remembered'); await tap('[data-a=monthview]'); want(await g.locator('.map .tile').count() > 6, 'back to blocks')
            # the categories inside each month
            await tap('.nav [data-a=year]'); await tap('[data-a=yearview]'); await snap('mix'); want(await g.locator('.river path').count() == await g.locator('.legend i').count() > 5 and await g.locator('.river button').count() == 12 and await g.locator('.legend button').count() == len({x['cat'] for x in (await store())['items'] if x['d'][:4] == '2026'}), 'mix'); flow = "document.querySelector('.river svg').outerHTML+JSON.stringify(document.querySelector('.river svg').getBoundingClientRect())"; same = await g.evaluate(flow); want(await g.evaluate("(()=>{const s=document.querySelector('.river svg').getBoundingClientRect(),a=document.querySelector('#app').getBoundingClientRect(),m=[...document.querySelectorAll('.river span')].map(e=>e.getBoundingClientRect());return s.right>=a.right-1&&(innerWidth>innerHeight&&innerHeight<600||s.left<=a.left+1)&&m.every((r,i)=>Math.abs((r.left+r.right)/2-s.left-s.width*(i+.5)/12)<1)})()"), 'the river stops before the edge, or the months are not under it'); await tap('[data-a=bar][data-i="7"]'); await snap('mix-august'); want(await g.evaluate(flow) == same, 'the river moved'); want(await g.evaluate("(()=>{const u=document.querySelector('.river .up'),f=document.querySelector('.river .flow');return u.innerHTML==f.innerHTML&&f.getBoundingClientRect().top-u.getBoundingClientRect().top>8&&Math.abs(u.getBoundingClientRect().height-f.getBoundingClientRect().height)<1})()"), 'the month lifts, in the same shape'); want('usual month' in await g.inner_text('.legend p') and all(x.endswith(('more', 'less', 'same')) for x in await g.locator('.legend em').all_inner_texts()), 'compared with a usual month'); t = [int(x.replace(',', '')) for x in await g.locator('.legend b').all_inner_texts()]; want(abs(sum(t) - int((await g.inner_text('.head .big')).replace(',', ''))) <= len(t), f'mix adds up {t}')
            await tap('.legend button'); await snap('mix-category'); want(await g.locator('.strip').count() == 1, 'one category from the mix'); await tap('[data-a=yearview]'); want(await g.locator('.river').count() == 1, 'back to the mix')
            # swiping to the year before: the river turns into that year's under the finger
            kept = await g.evaluate("localStorage.getItem('spent-v1')"); await g.evaluate("(()=>{const s=JSON.parse(localStorage.getItem('spent-v1'));s.items.push(...s.items.filter((x,i)=>x.cat!='c3'&&i%3).map(x=>({...x,id:'b'+x.id,d:'2025'+x.d.slice(4),c:Math.round(x.c*(.4+(+x.d.slice(5,7)*7%11)/8))})));localStorage.setItem('spent-v1',JSON.stringify(s))})()"); await g.reload(); await tap('.nav [data-a=year]'); await g.wait_for_timeout(300)
            shape = lambda: g.evaluate("[...document.querySelectorAll('.river .flow path')].map(e=>e.getAttribute('d')).join()"); total = lambda: g.inner_text('.big'); at = lambda: g.evaluate("[document.querySelector('.river').offsetHeight,document.querySelector('.head').offsetHeight]"); here, much = await shape(), await total(); far = min(w * .75, 560); y0 = h * .3
            touch = lambda kind, x=0: cdp.send('Input.dispatchTouchEvent', dict(type=kind, touchPoints=[] if kind == 'touchEnd' else [dict(x=x, y=y0)]))
            async def pull(a, b, wait=900):
                await touch('touchStart', a)
                for i in range(1, 7): await touch('touchMove', a + (b - a) * i / 6)
                await touch('touchEnd'); await g.wait_for_timeout(wait)
            await touch('touchStart', 40); await touch('touchMove', 50); await touch('touchMove', 50 + far * .5); await g.wait_for_timeout(80); half = await shape(); want(half != here and 'NaN' not in half and await total() != much, 'the river follows the finger'); await touch('touchMove', 50 + far * .7); await snap('turning'); await touch('touchMove', 50 + far * .99); await g.wait_for_timeout(80); near = await at(); await touch('touchEnd'); await g.wait_for_timeout(900)
            want('2025' in await title() and await g.evaluate('history.state.y') == '2025', 'swiped to last year: ' + await title()); there, size = await shape(), await at(); await snap('last-year'); want(all(abs(a - b) < 3 for a, b in zip(near, size)), f'no jump at the end {near} {size}')
            await pull(w * .5, w * .8); want('2025' in await title() and await shape() == there and not await g.evaluate("document.querySelector('.river').style.transform"), 'nothing before last year'); await pull(w * .8, w * .4); want('2026' in await title() and await shape() == here and await total() == much, 'swiped back to this year')
            await touch('touchStart', w * .5); await touch('touchMove', w * .5 + 10); await touch('touchMove', w * .5 + 40); await g.wait_for_timeout(150); await touch('touchEnd'); await g.wait_for_timeout(700); want('2026' in await title() and await shape() == here, 'a small nudge goes back'); await pull(8, w * .5); want('2026' in await title(), 'the edge belongs to the phone on Year')
            await tap('[data-a=ystep]'); await g.wait_for_timeout(350); want(await shape() not in (here, there), 'the arrow plays the same change'); await g.wait_for_timeout(900); want(await shape() == there and '2025' in await title(), 'the arrow arrives'); await tap('[data-a=ystep]'); await g.wait_for_timeout(1100)
            await g.evaluate("s=>localStorage.setItem('spent-v1',s)", kept); await g.reload(); await g.wait_for_timeout(200); await tap('.nav [data-a=year]')
            await tap('[data-a=yearview]'); want(await g.locator('.river').count() == 0, 'plain bars'); await tap('.nav [data-a=month]')
            # cash goes down with a new purchase, and typing a new total starts again
            await tap('[data-a=set]'); await g.fill('[data-f=cash]', '5,000.50'); await g.keyboard.press('Enter'); await g.wait_for_timeout(80); await snap('cash-settings'); await g.clock.set_fixed_time(NOW + dt.timedelta(minutes=1)); await tap('[data-a=back]'); want('5,001 cash' in await g.inner_text('.side'), 'cash shown')
            await add('Fun', '100.25'); await tap('.save'); await g.wait_for_timeout(200); await snap('cash'); want('4,900 cash' in await g.inner_text('.side'), 'cash went down'); await tap('[data-a=set]'); want(await g.input_value('[data-f=cash]') == '4,900.25', 'cash left'); await g.fill('[data-f=cash]', '-3'); await g.keyboard.press('Enter'); await g.wait_for_timeout(80); want(await g.input_value('[data-f=cash]') == '4,900.25', 'bad cash refused')
            await g.fill('[data-f=cash]', ''); await g.keyboard.press('Enter'); await g.wait_for_timeout(80); want('cash' not in await store(), 'cash cleared'); await tap('[data-a=back]')
            # paid in another currency, then changed, then an older purchase given one
            await add('Fun', '10'); await tap('[data-a=money]'); await snap('currencies'); await tap('[data-k=USD]'); await snap('foreign'); i = 7837; await tap('.save'); await g.wait_for_timeout(200); x = (await store())['items'][-1]; want(x['c'] == i and x['f'] == {'k': 'USD', 'a': 1000}, f'foreign saved {x}')
            await tap('[data-a=cat][data-id=c4]'); await g.wait_for_timeout(400); await tap(f'[data-id="{x["id"]}"]'); await tap('[data-k="del"]'); await tap('[data-k="5"]'); await g.fill('.note', 'Museum'); await tap('.back .under'); await tap('.row:has-text("Health")'); await snap('foreign-edit'); await tap('.save'); await g.wait_for_timeout(200)
            x = (await store())['items'][-1]; want((x['c'], x['cat'], x['n'], x['f']['a']) == (7835, 'c7', 'Museum', 1000), f'foreign edit {x}')
            await tap('.item'); o = await g.inner_text('.amt'); await tap('[data-a=money]'); await tap('[data-k=JPY]'); await tap('[data-k="9"]'); await tap('[data-k="0"]'); await snap('foreign-old'); await tap('.save'); await g.wait_for_timeout(200); x = [y for y in (await store())['items'] if y.get('f', {}).get('k') == 'JPY'][0]; want(f"{x['c'] / 100:g}" == f"{float(o.replace(',', '')):g}" and x['f']['a'] == 9000, 'total kept'); await tap('[data-a=back]')
            # a file of purchases is added, once
            more = json.dumps(dict(v=1, add=True, cats=[dict(id='unsure', name='?', colour=8)], items=[dict(id='n1', cat='unsure', c=777, d='2026-12-02', n='Mystery', t=1)])).encode(); n = len((await store())['items'])
            await tap('[data-a=set]')
            for want_n in (n + 1, n + 1): await g.locator('input[type=file]').set_input_files({'name': 'x.json', 'mimeType': 'application/json', 'buffer': more}); await g.wait_for_timeout(150); want(len((await store())['items']) == want_n, 'file added once')
            await snap('settings-after'); await tap('[data-a=back]'); await tap('[data-id=unsure]'); await snap('unsure'); await g.go_back(); await g.wait_for_timeout(200)
            await g.evaluate('s=>localStorage.setItem("spent-v1",s)', seed()); await g.reload(); await g.wait_for_timeout(200)
            # back button in the middle of adding, and reloading there
            await add('Home', '1234567.89'); await snap('huge'); await g.go_back(); await g.wait_for_timeout(200); want(await g.evaluate('history.state.v') == 'month' and len((await store())['items']) == 420, 'leaving Add'); await tap('.add'); await g.reload(); await g.wait_for_timeout(200); want(await g.locator('.map').count() == 1, 'reload while adding')
            await g.evaluate("localStorage.setItem('spent-v1','{broken')"); await g.reload(); await g.wait_for_timeout(200); want(await g.evaluate("localStorage.getItem('spent-v1-unreadable')") == '{broken', 'broken data set aside')
            await c.close()
        # offline
        c = await b.new_context(viewport=dict(width=390, height=760)); g = await c.new_page(); await g.goto(URL.replace('127.0.0.1', 'localhost')); await g.evaluate('navigator.serviceWorker.ready'); await g.wait_for_timeout(500); await g.reload(); await c.set_offline(True); await g.reload(); await g.wait_for_timeout(300); (None if await g.locator('.nav').count() else bad.append('offline')); await b.close()
    print('\n'.join(bad) or 'all good'); sys.exit(bool(bad))
asyncio.run(main())
