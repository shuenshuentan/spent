"""python3 tools/sync.py [folder for screenshots]
Two devices sharing through a stand-in for the database: joining, changes both ways, clashes, offline, deleting. Made-up spending. Never touches the real database."""
import asyncio, sys, json, os, functools, threading, http.server
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/spent-sync'; os.makedirs(OUT, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/'; rows = {}; bad = []; inbox = {}; mode = dict(up=True, ready=True, taps=False, sent=[])
def want(ok, what): (None if ok else bad.append(what))
async def database(route):
    b = route.request.post_data_json or {}; name = route.request.url.split('/')[-1]; mode['sent'].append(route.request.post_data)
    if not mode['up']: return await route.abort()
    if name.startswith('spent_tap'):
        head = {'access-control-allow-origin': '*'}
        if not mode['taps']: return await route.fulfill(status=404, json={'code': 'PGRST202'}, headers=head)
        box = inbox.setdefault(b['code'], []) if name == 'spent_taps_open' else inbox.get(b['code'], [])
        if name == 'spent_taps_get': return await route.fulfill(json=box, headers=head)
        if name == 'spent_taps_done': box[:] = [x for x in box if x['id'] not in b['ids']]
        if name == 'spent_taps_close': inbox.pop(b['code'], None)
        return await route.fulfill(status=204, headers=head)
    if not mode['ready']: return await route.fulfill(status=404, json={'code': 'PGRST202'}, headers={'access-control-allow-origin': '*'})
    r = rows.get(b['p_id']); out = None
    if name == 'spent_get': out = [dict(rev=r[0], data=None if r[0] == b['p_have'] else r[1])] if r else []
    elif name == 'spent_put':
        if b['p_rev'] == (r[0] if r else 0): rows[b['p_id']] = (b['p_rev'] + 1, b['p_data']); out = b['p_rev'] + 1
    elif name == 'spent_delete': rows.pop(b['p_id'], None); return await route.fulfill(status=204, headers={'access-control-allow-origin': '*'})
    await route.fulfill(json=out, headers={'access-control-allow-origin': '*'})
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        async def device(name, w, h):
            c = await b.new_context(viewport=dict(width=w, height=h), has_touch=True, is_mobile=True, service_workers='block', device_scale_factor=2); g = await c.new_page()
            g.on('pageerror', lambda e: bad.append(f'{name} error {e}')); await c.route('**/rest/v1/rpc/**', database); await g.goto(URL); return g
        async def data(g): return json.loads(await g.evaluate("localStorage.getItem('spent-v1')||'{\"items\":[]}'"))
        async def add(g, cat, keys, note):
            await g.tap('.add'); await g.tap(f'.row:has-text("{cat}")')
            for k in keys: await g.tap(f'[data-k="{k}"]')
            await g.fill('.note', note); await g.tap('.save'); await g.wait_for_timeout(200)
        async def settle(*gs):
            for _ in range(2):
                for g in gs: await g.evaluate("dispatchEvent(new Event('online'))"); await g.wait_for_timeout(250)
        notes = lambda s: sorted(i['n'] for i in s['items'])
        A = await device('phone', 390, 760); B = await device('ipad', 820, 1100)
        await add(A, 'Fun', '10', 'Secret concert'); await add(A, 'Groceries', '20', 'Rice'); await A.tap('[data-a=set]'); await A.fill('[data-f=cash]', '900'); await A.keyboard.press('Enter'); await A.tap('[data-a=sync]'); await A.screenshot(path=OUT + '/off.png')
        mode['ready'] = False; await A.tap('[data-a=syncstart]'); await A.wait_for_timeout(300); want('isn’t set up' in await A.inner_text('#say'), 'not ready'); mode['ready'] = True
        await A.tap('[data-a=syncstart]'); await A.wait_for_timeout(500); await A.screenshot(path=OUT + '/on.png'); code = await A.inner_text('.code'); want(await A.inner_text('.state') == 'Up to date', 'state')
        want(not any('concert' in (x or '') or code.replace(' ', '') in (x or '') for x in mode['sent']), 'sent something readable')
        await add(B, 'Health', '5', 'Plasters'); await B.tap('[data-a=set]'); await B.tap('[data-a=sync]')
        await B.fill('[data-f=code]', 'ABCD'); await B.tap('[data-a=syncjoin]'); want('isn’t complete' in await B.inner_text('#say'), 'short code'); await B.fill('[data-f=code]', 'A' * 24); await B.tap('[data-a=syncjoin]'); await B.wait_for_timeout(300); want('Nothing is shared' in await B.inner_text('#say'), 'wrong code')
        await B.fill('[data-f=code]', code.lower()); await B.tap('[data-a=syncjoin]'); await B.wait_for_timeout(500); await B.screenshot(path=OUT + '/joined.png'); want(notes(await data(B)) == ['Plasters', 'Rice', 'Secret concert'] and (await data(B))['cash']['c'] == 90000, 'joined')
        for g in (A, B): await g.tap('[data-a=back]'); await g.wait_for_timeout(100); await g.tap('[data-a=back]'); await g.wait_for_timeout(100)
        await settle(A, B); want(await data(A) == await data(B), 'same after joining')
        # changes both ways, apart and offline
        mode['up'] = False; await add(A, 'Fun', '7', 'Film'); await A.tap('[data-a=cat][data-id=c2]'); await A.tap('.item'); await A.wait_for_timeout(150); await A.tap('[data-a=drop]'); await A.wait_for_timeout(200); await A.tap('[data-a=back]'); await A.wait_for_timeout(200)
        await B.tap('[data-a=cat][data-id=c4]'); await B.tap('.item'); await B.wait_for_timeout(150); await B.fill('.note', 'Concert'); await B.tap('.save'); await B.wait_for_timeout(200); await B.tap('[data-a=back]'); await add(B, 'Home', '3', 'Lamp'); await settle(A, B)
        want(notes(await data(A)) == ['Film', 'Plasters', 'Secret concert'], 'offline keeps working'); mode['up'] = True; await settle(A, B)
        want(notes(await data(A)) == notes(await data(B)) == ['Concert', 'Film', 'Lamp', 'Plasters'], f'both ways {notes(await data(A))} {notes(await data(B))}')
        # half-typed work isn't interrupted, and lost data comes back instead of being deleted everywhere
        await A.tap('.add'); await A.tap('.row:has-text("Fun")'); await A.tap('[data-k="4"]'); await add(B, 'Home', '1', 'Bulb'); await settle(B, A); want(await A.inner_text('.amt') == '4', 'typing interrupted'); await A.tap('.save'); await settle(A, B); want(len((await data(B))['items']) == 6, 'after typing')
        await B.evaluate("localStorage.removeItem('spent-v1')"); await B.reload(); await B.wait_for_timeout(500); await settle(A, B); want(len((await data(A))['items']) == len((await data(B))['items']) == 6, 'lost data came back')
        # Apple Pay: turned on, collected once, filled in when the amount is missing, and shared with the other device
        await A.tap('[data-a=set]'); await A.tap('[data-a=pay]'); await A.screenshot(path=OUT + '/pay-off.png'); await A.tap('[data-a=payon]'); await A.wait_for_timeout(200); want('isn’t set up' in await A.inner_text('#say') and not inbox, 'inbox not ready'); mode['taps'] = True
        await A.tap('[data-a=payon]'); await A.wait_for_timeout(250); want(len(inbox) == 1 and code.replace(' ', '') not in inbox, 'inbox has its own code'); await A.screenshot(path=OUT + '/pay-on.png', full_page=True); box = list(inbox.values())[0]
        await A.evaluate("document.querySelector('.scroll').scrollTop=9999"); await A.screenshot(path=OUT + '/pay-on-end.png')
        when = await A.evaluate('new Date().toISOString()'); box += [dict(id='aaaa1111-0000', at=when, shop='LAMP', amount='HK$45.50'), dict(id='bbbb2222-0000', at=when, shop='Kiosk', amount=''), dict(id='cccc3333-0000', at=when, shop='', amount='')]; await A.tap('[data-a=back]'); await A.wait_for_timeout(150); await A.tap('[data-a=back]'); await A.wait_for_timeout(150)
        mode['up'] = False; await settle(A); want(len(box) == 3, 'nothing lost offline'); mode['up'] = True; await settle(A, B, A); x = [i for i in (await data(A))['items'] if i['n'] == 'LAMP']; want(len(x) == 1 and x[0]['c'] == 4550 and x[0]['cat'] == 'c3', f'collected {x}'); want(not box, 'inbox emptied'); await A.screenshot(path=OUT + '/pay-added.png')
        await settle(A, B); want('LAMP' in notes(await data(B)), 'reached the other device')
        # after the first one, Octopus and zeros say nothing and aren't listed, but a named shop without an amount still is
        lost = lambda: A.evaluate("JSON.parse(localStorage.getItem('spent-missed')).map(x=>x.n)"); quiet = lambda: A.evaluate("document.querySelector('#say').textContent=''"); await quiet()
        box += [dict(id='dddd4444-0000', at=when, shop='Octopus', amount=''), dict(id='eeee5555-0000', at=when, shop='Bus', amount='HK$0.00'), dict(id='ffff6666-0000', at=when, shop='', amount='')]; await settle(A); want(not box and await lost() == ['Kiosk', ''] and 'without an amount' not in (await A.locator('#say').text_content()), f'zeros are quiet {await lost()}')
        box += [dict(id='abab7777-0000', at=when, shop='Stall', amount='')]; await settle(A); want(await lost() == ['Kiosk', '', 'Stall'] and 'without an amount' in (await A.locator('#say').text_content()), f'a real shop still says so {await lost()}'); await A.evaluate("localStorage.setItem('spent-missed',JSON.stringify(JSON.parse(localStorage.getItem('spent-missed')).filter(x=>x.n!='Stall')))")
        await A.tap('[data-a=set]'); await A.tap('[data-a=pay]'); await A.wait_for_timeout(150); await A.screenshot(path=OUT + '/pay-missed.png'); await A.tap('[data-a=unmiss] >> nth=1'); want(await A.locator('.lost').count() == 1, 'removed the blank one'); await A.tap('[data-a=fillin]'); await A.tap('.row:has-text("Fun")'); await A.wait_for_timeout(400); want(await A.input_value('.note') == 'Kiosk', 'shop kept'); await A.tap('[data-k="8"]'); await A.tap('.save'); await A.wait_for_timeout(300); want('Kiosk' in notes(await data(A)) and await A.evaluate("localStorage.getItem('spent-missed')") == '[]', 'filled in')
        while await A.evaluate('history.state.n') > 0: await A.go_back(); await A.wait_for_timeout(150)
        # a shortcut that kept another code: a wrong one and the sync code are refused, then what waited there comes in and the left inbox is closed
        await A.tap('[data-a=set]'); await A.tap('[data-a=pay]'); await A.wait_for_timeout(150); want('Stall, no amount' in await A.inner_text('.heard'), 'last heard'); mine = list(inbox)[0]; theirs = 'ABCDEFGHJKMNPQRSTVWXYZ23'; inbox[theirs] = [dict(id='cdcd8888-0000', at=when, shop='Depot', amount='HK$12.00')]
        await A.fill('[data-f=paycode]', 'ABCD'); await A.tap('[data-a=payuse]'); want('isn’t complete' in await A.inner_text('#say'), 'short code'); await A.fill('[data-f=paycode]', code); await A.tap('[data-a=payuse]'); want('your sync code' in await A.inner_text('#say') and list(inbox) == [mine, theirs], 'sync code refused')
        await A.fill('[data-f=paycode]', theirs.lower()); await A.tap('[data-a=payuse]'); await A.wait_for_timeout(500); want(list(inbox) == [theirs] and not inbox[theirs] and 'Depot' in notes(await data(A)) and 'Depot, HK$12.00' in await A.inner_text('.heard'), f'took over the code {inbox}'); await A.screenshot(path=OUT + '/pay-used.png')
        await A.tap('[data-a=payoff]'); await A.tap('[data-a=payoff]'); await A.wait_for_timeout(300); want(not inbox and not await A.evaluate("localStorage.getItem('spent-inbox')"), 'turned off'); await A.tap('[data-a=back]'); await A.wait_for_timeout(150); await A.tap('[data-a=back]'); await A.wait_for_timeout(150)
        x = [i['id'] for i in (await data(A))['items'] if i['n'] in ('LAMP', 'Kiosk', 'Depot')]; await A.evaluate("x=>{const s=JSON.parse(localStorage.getItem('spent-v1'));s.items=s.items.filter(i=>!x.includes(i.id));localStorage.setItem('spent-v1',JSON.stringify(s))}", x); await A.reload(); await A.wait_for_timeout(400); await settle(A, B)
        # a newer app elsewhere, then deleting the shared copy
        await A.tap('[data-a=set]'); await A.tap('[data-a=sync]'); await A.tap('[data-a=syncerase]'); await A.tap('[data-a=syncerase]'); await A.wait_for_timeout(300); want(not rows, 'erased'); await settle(B); want(not await B.evaluate("localStorage.getItem('spent-sync')") and len((await data(B))['items']) == 6 and len((await data(A))['items']) == 6, 'erased and kept here')
        await b.close()
    print('\n'.join(bad) or 'all good'); sys.exit(bool(bad))
asyncio.run(main())
