"""python3 tools/icon.py: draws the logo, four blocks and a round-ended $ whose colours swap where it crosses them. Needs Pillow and Chrome."""
import os, subprocess, tempfile
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T, P, B, A = '#F4512C', '#EE7DB0', '#2F55E6', '#F0A202'
S = 'M67.4 31.4C64 26 58.4 23 51 23C41.6 23 34.8 28.4 34.8 36.2C34.8 44.6 42 47.2 51 50C60.4 52.9 67.6 55.8 67.6 64.2C67.6 71.8 60.6 77 51 77C43.6 77 37.8 74 34.4 68.8'
def four(a, b, c, d): return f'<path fill="{a}" d="M0 0H62.2V62.2H0z"/><path fill="{b}" d="M62 0H100V62.2H62z"/><path fill="{c}" d="M0 62H38.2V100H0z"/><path fill="{d}" d="M38 62H100V100H38z"/>'
def svg(): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><mask id="s" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><path d="{S}M51 14.500V85.500" fill="none" stroke="#fff" stroke-width="9.4" stroke-linecap="round" stroke-linejoin="round"/></mask>{four(T, P, B, A)}<g mask="url(#s)">{four(P, T, A, B)}</g></svg>'
s = svg(); open(ROOT + '/icons/icon.svg', 'w').write(s); d = tempfile.mkdtemp()
open(d + '/i.html', 'w').write('<style>body{margin:0;overflow:hidden}svg{display:block;width:1024px;height:1024px}</style>' + s)
subprocess.run(['google-chrome', '--headless', '--no-sandbox', '--window-size=1024,1024', f'--screenshot={d}/i.png', d + '/i.html'], stderr=subprocess.DEVNULL, check=True)
im = Image.open(d + '/i.png').convert('RGB')
for n, f in ((512, 'icon-512'), (192, 'icon-192'), (180, 'apple-touch-icon')): im.resize((n, n), Image.LANCZOS).save(f'{ROOT}/icons/{f}.png')
