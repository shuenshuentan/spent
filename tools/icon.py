"""python3 tools/icon.py [corner]: draws the logo, the river from Year on white with a white $ where the blue swells.
corner is how round the ends are, from 0 (sharp) to 4.7 (fully round). Needs shapely, Pillow and Chrome."""
import os, subprocess, sys, tempfile
from PIL import Image
from shapely.affinity import scale, translate
from shapely.geometry import LineString
from shapely.ops import unary_union
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CORNER, W, SIZE = 1.2, 9.8, 0.319
T, P, B, A = '#F4512C', '#EE7DB0', '#2F55E6', '#F0A202'
S = [(67.2, 31), (63.8, 26), (58.4, 23), (51, 23), (41.6, 23), (34.8, 28.4), (34.8, 36.2), (34.8, 44.6), (42, 47.2), (51, 50), (60.4, 52.9), (67.6, 55.8), (67.6, 64.2), (67.6, 71.8), (60.6, 77), (51, 77), (43.6, 77), (37.8, 74), (34.2, 68.6)]
def curve(p, n=60):
    out = [p[0]]
    for i in range(0, len(p) - 1, 3):
        a, b, c, d = p[i:i + 4]; out += [tuple((1 - t) ** 3 * a[j] + 3 * t * (1 - t) ** 2 * b[j] + 3 * t * t * (1 - t) * c[j] + t ** 3 * d[j] for j in (0, 1)) for t in (k / n for k in range(1, n + 1))]
    return out
def path(r):
    soft = lambda g: g.buffer(-r, 24).buffer(r, 24) if r else g
    g = unary_union([soft(LineString(curve(S)).buffer(W / 2, cap_style='flat')), soft(LineString([(51, 10.5), (51, 89.5)]).buffer(W / 2, cap_style='flat'))])
    g = translate(scale(g, SIZE, SIZE, origin=(51, 50)), 50 - 51, 52 - 50).simplify(0.004)
    return ''.join('M' + 'L'.join(f'{x:.2f} {y:.2f}' for x, y in q.coords[:-1]) + 'Z' for h in getattr(g, 'geoms', [g]) for q in [h.exterior, *h.interiors])
# The river: where its months are, and the edges of its bands there, from the top one down. The middle one is the widest.
X = (-10, 14, 50, 86, 112)
EDGES = [(24, 30, 7, 34, 22), (38, 40, 21, 42, 36), (47, 46, 30, 48, 45), (66, 58, 74, 58, 66), (78, 68, 93, 66, 80)]
def flow(p): return f'{p[0][0]} {p[0][1]}' + ''.join(f'C{(a + x) / 2:g} {b} {(a + x) / 2:g} {y} {x} {y}' for (a, b), (x, y) in zip(p, p[1:]))
def river(): return ''.join(f'<path fill="{c}" d="M{flow(list(zip(X, a)))}L{flow(list(zip(X, b))[::-1])}Z"/>' for c, a, b in zip((T, P, B, A), EDGES, EDGES[1:]))
def svg(r=CORNER): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="#fff" d="M0 0H100V100H0z"/>{river()}<path fill="#fff" fill-rule="evenodd" d="{path(r)}"/></svg>'
def shoot(html, out, w, h, k=1): subprocess.run(['google-chrome', '--headless', '--no-sandbox', f'--force-device-scale-factor={k}', f'--window-size={w},{h}', f'--screenshot={out}', html], stderr=subprocess.DEVNULL, check=True)
if __name__ == '__main__':
    s = svg(float(sys.argv[1]) if len(sys.argv) > 1 else CORNER); open(ROOT + '/icons/icon.svg', 'w').write(s); d = tempfile.mkdtemp()
    open(d + '/i.html', 'w').write('<style>body{margin:0;overflow:hidden}svg{display:block;width:1024px;height:1024px}</style>' + s); shoot(d + '/i.html', d + '/i.png', 1024, 1024)
    im = Image.open(d + '/i.png').convert('RGB')
    for n, f in ((512, 'icon-512'), (192, 'icon-192'), (180, 'apple-touch-icon')): im.resize((n, n), Image.LANCZOS).save(f'{ROOT}/icons/{f}.png')
