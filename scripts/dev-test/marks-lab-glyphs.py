# Dev-only: our own typeface's capitals as plain shapes, for a team's lettering (src/new/dev/marks-lab). Shapes need no font where they're drawn, so the same letters can go in the app, on the
# party's own page and in a link's picture, and they can be cut, outlined and given depth. Archivo is under the Open Font License, which allows it.
#
#   python scripts/dev-test/marks-lab-glyphs.py          writes src/new/dev/marks-lab/glyphs.ts
#
# Needs fontTools and brotli. The letters are spaced by eye's rule, not the font's: the gap between two shapes is measured down their whole height, so L and A tuck in and N and Y don't touch.
import json, os
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.basePen import BasePen
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
WIDTHS = {"tight": 64}
GAP = {"tight": 34}
A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"

class Flat(BasePen):
    """The outline as short straight pieces, to measure."""
    def __init__(s, g): super().__init__(g); s.segs = []; s.p = None; s.s0 = None
    def _moveTo(s, p): s.p = s.s0 = p
    def _lineTo(s, p): s.segs.append((s.p, p)); s.p = p
    def _curveToOne(s, a, b, c):
        p0 = s.p
        for i in range(1, 9):
            t = i / 8; q = tuple((1-t)**3*p0[k] + 3*(1-t)**2*t*a[k] + 3*(1-t)*t*t*b[k] + t**3*c[k] for k in (0, 1)); s.segs.append((s.p, q)); s.p = q
    def _closePath(s):
        if s.p != s.s0: s.segs.append((s.p, s.s0))

out = {}
for name, w in WIDTHS.items():
    f = instantiateVariableFont(TTFont(os.path.join(root, "src/play/fonts/archivo-italic.woff2")), {"wght": 900, "wdth": w})
    gs, cmap, cap = f.getGlyphSet(), f.getBestCmap(), f["OS/2"].sCapHeight
    k = 100 / cap; paths, edge = {}, {}
    rows = [cap * (i + .5) / 24 for i in range(24)]; lean = 0.1763
    for ch in A:
        g = gs[cmap[ord(ch)]]; fl = Flat(gs); g.draw(fl)
        def at(y):
            xs = [a[0] + (b[0]-a[0])*(y-a[1])/(b[1]-a[1]) for a, b in fl.segs if (a[1] <= y) != (b[1] <= y)]
            return (min(xs) - y*lean, max(xs) - y*lean) if xs else None
        prof = [at(y) for y in rows]; L = min(p[0] for p in prof if p); R = max(p[1] for p in prof if p); edge[ch] = (prof, L, R)
        sp = SVGPathPen(gs, ntos=lambda v: ("%.1f" % v).rstrip("0").rstrip(".") or "0"); g.draw(TransformPen(sp, (k, 0, 0, -k, -L*k, 100))); paths[ch] = [sp.getCommands(), round((R-L)*k, 1)]
    # How far the second letter comes in on the first, both measured from their own upright edges.
    pull = {}
    for a in A:
        row = []
        for b in A:
            pa, _, Ra = edge[a]; pb, Lb, _ = edge[b]
            gaps = [min((Ra - p[1]) + (q[0] - Lb), 260) for p, q in zip(pa, pb) if p and q]
            near = min(gaps) * .55 + sorted(gaps)[len(gaps)//3] * .45
            near = min(near, min(gaps) + GAP[name] * .42)  # (never closer than a clear gap: a hairline between two letters reads as a flaw)
            row.append(round((GAP[name] - near) * k, 1))
        pull[a] = row
    out[name] = {"paths": paths, "gap": pull}
open(os.path.join(root, "src/new/dev/marks-lab/glyphs.ts"), "w", encoding="utf-8", newline="\r\n").write(
    "// Written by scripts/dev-test/marks-lab-glyphs.py: Archivo's heaviest italic capitals as shapes 100 high, each with its width, and the room between any two (A to Z).\n"
    "export const GLYPHS: Record<\"tight\", { paths: Record<string, [string, number]>; gap: Record<string, number[]> }> = " + json.dumps(out, separators=(",", ":")).replace("},\"gap\"", "},\n\"gap\"") + ";\n")
print({n: (len(json.dumps(v)), [ (c, v["paths"][c][1]) for c in "NYGDI"], v["gap"]["L"][0], v["gap"]["N"][24]) for n, v in out.items()})
