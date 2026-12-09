"""
从标题字体中提取字形轮廓（用于开屏「一笔一笔写出来」的动画）。
输出 assets/title_glyphs.js：每个字母的填充路径 + 按书写顺序采样的轮廓点。
用法：python3 tools/make_title_glyphs.py assets/fonts/MedievalCurl.ttf
依赖：pip install fonttools
"""
import sys, json, os, string
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
from fontTools.pens.svgPathPen import SVGPathPen

class SamplePen(BasePen):
    def __init__(self, gs, step=9):
        super().__init__(gs); self.contours = []; self.cur = None; self.step = step
    def _add(self, p):
        self.cur.extend([round(p[0]), round(p[1])])
    def _moveTo(self, p):
        self.cur = []; self.contours.append(self.cur); self._add(p); self.last = p
    def _lineTo(self, p):
        a = self.last; n = max(1, int(((p[0]-a[0])**2 + (p[1]-a[1])**2) ** 0.5 / self.step))
        for i in range(1, n + 1): self._add((a[0] + (p[0]-a[0]) * i / n, a[1] + (p[1]-a[1]) * i / n))
        self.last = p
    def _curveToOne(self, p1, p2, p3):
        a = self.last; L = sum(((q[0]-r[0])**2 + (q[1]-r[1])**2) ** 0.5 for q, r in [(a, p1), (p1, p2), (p2, p3)])
        n = max(2, int(L / self.step))
        for i in range(1, n + 1):
            t = i / n; u = 1 - t
            self._add((u**3*a[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t**3*p3[0], u**3*a[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t**3*p3[1]))
        self.last = p3
    def _qCurveToOne(self, p1, p2):
        a = self.last; L = sum(((q[0]-r[0])**2 + (q[1]-r[1])**2) ** 0.5 for q, r in [(a, p1), (p1, p2)])
        n = max(2, int(L / self.step))
        for i in range(1, n + 1):
            t = i / n; u = 1 - t
            self._add((u*u*a[0] + 2*u*t*p1[0] + t*t*p2[0], u*u*a[1] + 2*u*t*p1[1] + t*t*p2[1]))
        self.last = p2
    def _closePath(self):
        if self.cur and len(self.cur) >= 2: self.cur.extend(self.cur[:2])
    def _endPath(self): pass

font = TTFont(sys.argv[1]); gs = font.getGlyphSet(); cmap = font.getBestCmap()
chars = {}
for ch in string.ascii_letters + string.digits + ".,;:!?'’-&()":
    gn = cmap.get(ord(ch))
    if not gn: continue
    sp = SVGPathPen(gs); gs[gn].draw(sp)
    pp = SamplePen(gs); gs[gn].draw(pp)
    chars[ch] = {'adv': gs[gn].width, 'd': sp.getCommands(), 'c': [c for c in pp.contours if len(c) >= 4]}
hhea = font['hhea']
out = {'upem': font['head'].unitsPerEm, 'asc': hhea.ascent, 'desc': hhea.descent, 'chars': chars}
dst = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'title_glyphs.js')
with open(dst, 'w') as f: f.write('window.TITLE_GLYPHS = ' + json.dumps(out, separators=(',', ':')) + ';\n')
print('saved', dst, round(os.path.getsize(dst) / 1e3), 'KB', len(chars), 'glyphs')
