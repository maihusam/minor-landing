"""Makes the page's pictures and loops from the recording of the real app (../showcase-video/work/frames).
Every crop follows the edge of a whole card or window, so no text is ever cut."""
import json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.join(HERE, '..', 'showcase-video', 'work', 'frames'); OUT = os.path.join(HERE, 'public', 'ui')
meta = {c: json.load(open(os.path.join(SRC, c, 'clip.json'))) for c in os.listdir(SRC) if os.path.exists(os.path.join(SRC, c, 'clip.json'))}
def frame(c, n): return Image.open(os.path.join(SRC, c, f'{min(max(0, int(n)), meta[c]["frames"] - 1):05d}.jpg')).convert('RGB')
def cut(im, box): k = im.width / BASE; return im.crop([round(v * k) for v in box])
def still(name, c, t, box, w, q=84): cut(frame(c, t * 60), box).resize((w, round(w * (box[3] - box[1]) / (box[2] - box[0]))), Image.LANCZOS).save(os.path.join(OUT, name + '.webp'), quality=q, method=6)
FULL = (0, 0, 1600, 900); BASE = 1600
def arrow(s):
    k = 4; im = Image.new('RGBA', (int(22 * s * k), int(28 * s * k))); d = ImageDraw.Draw(im)
    p = [((x + 3) * s * k, (y + 2) * s * k) for x, y in ((0, 0), (0, 17.2), (4.3, 13.2), (7.2, 19.9), (10, 18.7), (7.2, 12.2), (13, 12.2))]
    d.line(p + [p[0], p[1]], fill='white', width=int(2.6 * s * k), joint='curve'); d.polygon(p, fill='#111'); return im.resize((im.width // k, im.height // k), Image.LANCZOS)
def loop(name, c, a, b, box, w, hold=0, fade=0.4, crf=25, pointer=True, fps=30):
    h = round(w * (box[3] - box[1]) / (box[2] - box[0]) / 2) * 2; s = w / (box[2] - box[0]); pic = arrow(s * 1.05)
    def at(t):
        n = min(t, b) * 60; im = cut(frame(c, n), box).resize((w, h), Image.LANCZOS)
        if pointer:
            x, y, _ = meta[c]['track'][min(int(n), meta[c]['frames'] - 1)]; im.paste(pic, (round((x - box[0]) * s - 3 * s), round((y - box[1]) * s - 2 * s)), pic)
        return im
    total = b - a + hold; first = [at(a + i / fps) for i in range(int(fade * fps))]
    ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h}', '-r', str(fps), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryslow', '-crf', str(crf), '-profile:v', 'high', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', '-an', os.path.join(OUT, name + '.mp4')], stdin=subprocess.PIPE)
    n = int(total * fps); f = len(first)
    for i in range(f, n + f):                       # the end melts into the beginning, so the loop has no jump
        if i < n: im = at(a + i / fps)
        else: im = Image.blend(at(a + i / fps), first[i - n], (i - n + 1) / (f + 1))
        ff.stdin.write(im.tobytes())
    ff.stdin.close(); ff.wait()
    at(a + fade).save(os.path.join(OUT, name + '.webp'), quality=84, method=6)
M = lambda c, k: meta[c]['marks'][k]
RAW = os.path.join(HERE, '.work', 'raw')
def raw(n): return Image.open(os.path.join(RAW, n + '.png')).convert('RGB')
def save(im, name, w, q): im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).save(os.path.join(OUT, name + '.webp'), quality=q, method=6)
for th in ('dark', 'light'):
    flat = {'dark': (12, 13, 14), 'light': (245, 245, 243)}[th]; big = raw('alerts-' + th)
    for name, w, q in (('alerts-' + th, 2400, 82), (f'alerts-{th}-s', 1100, 80)): save(big, name, w, q)
    for v in ('overview', 'timeline', 'cases'): save(raw(f'{v}-{th}-p'), f'{v}-{th}-p', 1080, 80)
    save(raw('timeline-' + th), 'timeline-' + th, 2400, 82); save(raw('timeline-' + th), f'timeline-{th}-s', 1100, 80)
    k = big.width / 1712; panel = big.crop([round(v * k) for v in (357, 54, 1254, 950)])   # the whole detail panel
    h = panel.height; page = Image.new('RGB', (round(h * 1.1), h), big.getpixel((big.width // 2, int(40 * k)))); page.paste(panel, ((page.width - panel.width) // 2, 0)); save(page, f'alerts-{th}-p', 1080, 82)
save(raw('normal'), 'normal', 1100, 88); save(raw('hours'), 'hours', 1100, 88)
if 'stills' not in sys.argv:
    if not os.path.exists(os.path.join(OUT, 'hero.mp4')):
        still('overview-dark', 'hero', 1, FULL, 2400); loop('hero', 'globe', 1.2, 7.6, FULL, 1600, fade=0.5, crf=24)
    SRC = os.path.join(HERE, '.work', 'frames'); BASE = 1100
    meta = {c: json.load(open(os.path.join(SRC, c, 'clip.json'))) for c in ('verify', 'palette', 'zoom')}
    loop('timeline', 'zoom', 0, meta['zoom']['frames'] / 60 - 0.05, (24, 160, 1076, 660), 1760, hold=1.2, crf=23)
    loop('search', 'palette', 0.1, meta['palette']['frames'] / 60 - 0.05, (284, 100, 816, 632), 1060, hold=1.4, pointer=False)
    loop('checks', 'verify', 0.1, meta['verify']['frames'] / 60 - 0.05, (293, 471, 789, 659), 1080, hold=1.2)
