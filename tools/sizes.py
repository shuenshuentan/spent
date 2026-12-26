"""python3 tools/sizes.py [folder for screenshots]
Opens every screen at the sizes of real iPhones and iPads, with their status bar and home bar, and turns the iPad round. Made-up spending. Needs playwright and Chrome."""
import asyncio, sys, json, os, re, random, functools, threading, http.server, datetime as dt
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/spent-sizes'; os.makedirs(OUT, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/'; NOW = dt.datetime(2026, 12, 24, 9, 0)
src = open(os.path.join(ROOT, 'tools/smoke.py')).read(); exec(src[src.index('def seed'):src.index('async def main')])  # the same spending and the same fit check
PART = [x for x in os.environ.get('ONLY', '').split(',') if x]  # ONLY=iphone,ipad-11 runs just those
def full():
    s = json.loads(seed()); s['cash'] = dict(c=1234567, d='2026-12-24', t=10**14); s['items'].append(dict(id='old', cat='c1', c=5000, d='2025-12-02', n='', t=1)); return json.dumps(s)
def pair():
    s = json.loads(full()); s['items'] = [x for x in s['items'] if x['id'] != 'old']; s['items'] += [{**x, 'id': 'b' + x['id'], 'd': '2025' + x['d'][4:], 'c': max(1, int(x['c'] * f))} for x in s['items'] for f in [.6 + .8 * ((int(x['d'][5:7]) * 7) % 11) / 10]]; return json.dumps(s)
OVER = """()=>[...document.querySelectorAll('.both b')].map(e=>{const q=document.createRange();q.selectNodeContents(e);return q.getBoundingClientRect()}).map((x,i,l)=>i&&x.left<l[i-1].right&&x.top<l[i-1].bottom-4&&x.bottom>l[i-1].top+4?'amounts touch '+i:'').filter(Boolean).concat([...document.querySelectorAll('.both button')].map(b=>{const q=document.createRange();q.selectNodeContents(b.querySelector('b'));const t=q.getBoundingClientRect(),i=b.querySelector('i:not(.was)').getBoundingClientRect(),w=b.querySelector('.was').getBoundingClientRect(),l=innerWidth;return Math.abs((t.left+t.right-i.left-i.right)/2)>1||Math.abs(t.bottom-i.top)>8||Math.abs(w.bottom-i.bottom)>1||t.right>l?[b.textContent,t.left,t.right,i.left,i.right,t.bottom,i.top,w.bottom,i.bottom].join(' '):''}).filter(Boolean),document.querySelectorAll('.both button').length==12?[]:['no bars'])"""
# width, height, then what the status bar, right, home bar and left cover
SIZES = [('iphone-se1', 320, 568, 20, 0, 0, 0), ('iphone-se', 375, 667, 20, 0, 0, 0), ('iphone-mini', 375, 812, 50, 0, 34, 0), ('iphone', 393, 852, 59, 0, 34, 0), ('iphone-max', 440, 956, 62, 0, 34, 0), ('iphone-side', 852, 393, 0, 59, 21, 59), ('iphone-se-side', 667, 375, 0, 0, 0, 0), ('iphone-max-side', 956, 440, 0, 62, 21, 62),
         ('ipad-mini', 744, 1133, 32, 0, 20, 0), ('ipad-mini-side', 1133, 744, 32, 0, 20, 0), ('ipad-9', 810, 1080, 20, 0, 0, 0), ('ipad-9-side', 1080, 810, 20, 0, 0, 0), ('ipad-11', 834, 1210, 32, 0, 20, 0), ('ipad-11-side', 1210, 834, 32, 0, 20, 0), ('ipad-13', 1032, 1376, 32, 0, 20, 0), ('ipad-13-side', 1376, 1032, 32, 0, 20, 0),
         ('window-half', 600, 834, 32, 0, 20, 0), ('window-third', 375, 834, 32, 0, 20, 0), ('window-wide', 900, 700, 32, 0, 20, 0)]
MORE = """([t,r,b,l])=>{const o=[],V=innerWidth,H=innerHeight;
 for(const e of document.querySelectorAll('#app .ic svg,#app h1:not(.sr),#app .big')){const q=document.createRange();q.selectNodeContents(e);const x=e.matches('svg')?e.getBoundingClientRect():q.getBoundingClientRect();if(!x.width)continue;if(x.top<t||x.left<l||x.right>V-r)o.push('under the edge '+(e.className.baseVal??(e.className||e.tagName))+e.textContent.slice(0,16))}
 const m=document.querySelector('.map');if(m){const a=m.getBoundingClientRect();if(a.height<120)o.push('map only '+Math.round(a.height));for(const x of m.querySelectorAll('.tile')){const c=x.getBoundingClientRect();if(c.right>a.right+1||c.bottom>a.bottom+1)o.push('block outside the map')}}
 const kids=[...document.querySelectorAll('.top>*,.sumline>*,.also,.nav,.bars,.strip,.facts,.legend,.map,.ledger')].filter(e=>e.textContent.trim()||e.matches('button,.map,.strip')).map(e=>[e.className||e.tagName,e.getBoundingClientRect()]);
 for(let i=0;i<kids.length;i++)for(let j=i+1;j<kids.length;j++){const a=kids[i][1],c=kids[j][1];if(Math.min(a.right,c.right)-Math.max(a.left,c.left)>2&&Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top)>2)o.push(kids[i][0]+' over '+kids[j][0])}
 return o}"""
async def main():
    bad = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        for name, w, h, *safe in SIZES:
            if PART and name not in PART: continue
            c = await b.new_context(viewport=dict(width=w, height=h), has_touch=True, is_mobile=True, service_workers='block', timezone_id='Asia/Hong_Kong'); g = await c.new_page(); g.on('pageerror', lambda e: bad.append(f'{name} error {e}')); await g.clock.set_fixed_time(NOW); await c.route('**/rest/v1/rpc/**', lambda r: r.abort())
            cdp = await c.new_cdp_session(g); inset = lambda s: cdp.send('Emulation.setSafeAreaInsetsOverride', {'insets': dict(zip(('top', 'right', 'bottom', 'left'), s))})
            await inset(safe); await g.goto(URL); await g.evaluate('s=>{localStorage.setItem("spent-v1",s);localStorage.setItem("spent-also","USD,CNY,JPY,GBP")}', full()); await g.reload()
            tap = lambda s: g.locator(s).first.click()
            async def snap(label, safe=safe):
                await g.wait_for_timeout(400); bad.extend(f'{name}/{label}: {x}' for x in await g.evaluate(FIT) + await g.evaluate(MORE, safe)); await g.screenshot(path=f'{OUT}/{name}-{label}.png')
            where = lambda: g.evaluate("[...document.querySelectorAll('.top button')].map(e=>[e.dataset.a+(e.dataset.by||''),Math.round(e.getBoundingClientRect().left),Math.round(e.getBoundingClientRect().top)])")
            await snap('month'); one = await where(); await tap('[data-by="-1"]'); await snap('november'); two = await where(); await tap('[data-a=monthview]'); await snap('list'); await tap('[data-a=select]'); await tap('.buy'); await snap('select'); await tap('[data-a=unselect]'); await tap('[data-a=monthview]')
            if [x for x in one if x not in two] or len(two) != 4: bad.append(f'{name}: buttons moved {one} {two}')
            await tap('.nav [data-a=month]'); await tap('.tile'); await snap('cat'); await tap('[data-a=back]'); await tap('.nav [data-a=year]'); await snap('year'); await tap('[data-a=yearview]'); await snap('mix'); await tap('[data-a=bar][data-i="7"]'); await snap('mix-one'); await tap('[data-a=yearview]'); await tap('[data-a=set], .nav [data-a=month]'); await g.wait_for_timeout(100)
            await tap('.add'); await snap('choose'); await tap('.row'); await tap('[data-k="7"]'); await snap('amount'); await tap('[data-a=money]'); await snap('money'); await g.goto(URL); await tap('[data-a=set]'); await snap('settings'); await g.evaluate("localStorage.setItem('spent-inbox','ABCDEFGHJKMNPQRSTVWXYZ23')"); await tap('[data-a=pay]'); await snap('pay'); await g.evaluate("localStorage.removeItem('spent-inbox')"); await tap('[data-a=back]'); await g.wait_for_timeout(200); await tap('[data-a=shown]'); await snap('shown'); await tap('[data-a=back]'); await g.wait_for_timeout(200); await tap('[data-a=back]'); await g.wait_for_timeout(200)
            # with all of last year written down too, both years stand side by side
            await g.evaluate('s=>localStorage.setItem("spent-v1",s)', pair()); await g.goto(URL); await tap('.nav [data-a=year]'); await snap('both'); off = await g.evaluate(OVER); bad.extend(f'{name}: amount not over its bar {x}' for x in off)
            await tap('.strip button'); await snap('both-one'); await tap('[data-a=bar][data-i="7"]'); await snap('both-month'); await tap('[data-a=set], .nav [data-a=month]'); await g.wait_for_timeout(100)
            if 'ipad' in name:
                s = [safe[0], 0, safe[2], 0]; await g.set_viewport_size(dict(width=h, height=w)); await inset(s); await snap('turned', s)
            await c.close()
        await b.close()
    print('\n'.join(bad) or 'all good'); sys.exit(bool(bad))
asyncio.run(main())
