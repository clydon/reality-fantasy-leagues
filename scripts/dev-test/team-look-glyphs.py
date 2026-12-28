# Dev-only: our own typeface's capitals as plain shapes, for a team's lettering (src/lib/team-look). Shapes need no font where they're drawn, so the same letters go in the app, on the party's page and in a
# link's picture. Each letter's block side (what it'd show standing off the card, run back down the split's own slant) is worked out here too, whole, so a team is two or three shapes on a page and never a stack
# of thirty. Archivo is under the Open Font License, which allows it.
#
#   python scripts/dev-test/team-look-glyphs.py          writes src/lib/team-look/glyphs.ts
#
# Needs fontTools, brotli and shapely (pip, in an environment of its own). The letters are spaced by eye's rule, not the font's: the gap between two shapes is measured down their whole height, so L and A tuck in
# and N and Y don't touch.
import json, os
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.basePen import BasePen
from shapely.geometry import Polygon
from shapely.ops import unary_union

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
WIDTH, GAP, DEPTH, SLANT, ROUND = 64, 34, 16, 0.4, 1.25
CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ045&-"  # (the numerals: Schalke 04, Mainz 05. They're sent to every phone, so no more than teams have.)
LEVELS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"  # a letter a unit, from 60 in to 3 apart

f = instantiateVariableFont(TTFont(os.path.join(root, "src/play/fonts/archivo-italic.woff2")), {"wght": 900, "wdth": WIDTH})
gs, cmap, cap = f.getGlyphSet(), f.getBestCmap(), f["OS/2"].sCapHeight
k = 100 / cap

class Pen(BasePen):
    """The outline twice: as it's drawn (lines and quadratics), and as short straight pieces to measure."""
    def __init__(s, g): super().__init__(g); s.cs = []
    def _moveTo(s, p): s.cs.append({"at": p, "ops": [], "pts": [p]})
    def _lineTo(s, p): c = s.cs[-1]; c["ops"].append((p,)); c["pts"].append(p)
    def _qCurveToOne(s, a, b):
        c = s.cs[-1]; p = c["pts"][-1]; c["ops"].append((a, b))
        for i in range(1, 9): t = i / 8; c["pts"].append(tuple((1-t)**2*p[j] + 2*(1-t)*t*a[j] + t*t*b[j] for j in (0, 1)))
    def _closePath(s): pass

n10 = lambda v: int(round(v * 10))
def num(vals):
    out = ""
    for v in vals: s = str(v); out += s if not out or s[0] == "-" else " " + s
    return out
def drawn(contours):
    """Contours of (points...) steps in tenths, each step from the last: a word sets them down anywhere with one move."""
    out, at = "", (0, 0)
    for start, ops in contours:
        out += "m" + num([start[0]-at[0], start[1]-at[1]]); at = start; last = "l"
        for op in ops:
            cmd = "q" if len(op) == 2 else "l"; vals = [q for p in op for q in (p[0]-at[0], p[1]-at[1])]
            if not any(vals): continue
            body = num(vals); out += cmd + body if cmd != last or out[-1] in "mz" else ("" if body[0] == "-" else " ") + body
            last = cmd; at = op[-1]
        out += "z"; at = start
    return out

paths, sides, wide, edge, rows = {}, {}, {}, {}, [cap * (i + .5) / 24 for i in range(24)]
lean = 0.1763
for ch in CHARS:
    pen = Pen(gs); gs[cmap[ord(ch)]].draw(pen)
    segs = [(a, b) for c in pen.cs for a, b in zip(c["pts"], c["pts"][1:] + c["pts"][:1])]
    def at(y):
        xs = [a[0] + (b[0]-a[0])*(y-a[1])/(b[1]-a[1]) for a, b in segs if (a[1] <= y) != (b[1] <= y)]
        return (min(xs) - y*lean, max(xs) - y*lean) if xs else None
    prof = [at(y) for y in rows]; L = min(p[0] for p in prof if p); R = max(p[1] for p in prof if p)
    edge[ch] = (prof, L, R); wide[ch] = n10((R - L) * k)
    to = lambda p: ((p[0] - L) * k, 100 - p[1] * k); ten = lambda p: (n10(p[0]), n10(p[1]))
    paths[ch] = drawn([(ten(to(c["at"])), [tuple(ten(to(p)) for p in op) for op in c["ops"]]) for c in pen.cs])
    # The block: everywhere the letter passes on its way back and down.
    face = None
    for poly in sorted((Polygon([to(p) for p in c["pts"]]).buffer(0) for c in pen.cs), key=lambda p: -p.area): face = poly if face is None else face.symmetric_difference(poly)
    v = (-SLANT * DEPTH, DEPTH); move = lambda p: (p[0] + v[0], p[1] + v[1])
    quads = [Polygon([to(a), to(b), move(to(b)), move(to(a))]).buffer(0) for a, b in segs if a != b]
    block = unary_union([face, *quads, Polygon()]).buffer(ROUND, quad_segs=2).simplify(0.22)
    far = unary_union([block]);
    polys = list(far.geoms) if far.geom_type == "MultiPolygon" else [far]
    rings = [r for p in polys for r in (p.exterior, *(i for i in p.interiors if Polygon(i).area > 6))]
    sides[ch] = drawn([(ten(r.coords[0]), [(ten(p),) for p in r.coords[1:-1]]) for r in rings])
pull = ""
for a in CHARS:
    for b in CHARS:
        pa, _, Ra = edge[a]; pb, Lb, _ = edge[b]
        gaps = [min((Ra - p[1]) + (q[0] - Lb), 260) for p, q in zip(pa, pb) if p and q] or [0]
        near = min(min(gaps) * .55 + sorted(gaps)[len(gaps)//3] * .45, min(gaps) + GAP * .42)  # (never closer than a clear gap: a hairline between two letters reads as a flaw)
        pull += LEVELS[max(0, min(63, round((GAP - near) * k) + 60))]
j = lambda o: json.dumps(o, separators=(",", ":"))
open(os.path.join(root, "src/lib/team-look/glyphs.ts"), "w", encoding="utf-8", newline="\r\n").write(
    "// Written by scripts/dev-test/team-look-glyphs.py: Archivo's heaviest italic capitals as shapes a thousand high, each a run of steps from its own corner; the block each stands on; how wide each is; and the\n"
    "// room between any two, a letter a unit.\n"
    f"export const CHARS = {j(CHARS)};\nexport const FACE: Record<string, string> = {j(paths)};\nexport const BLOCK: Record<string, string> = {j(sides)};\nexport const WIDE: Record<string, number> = {j(wide)};\nexport const ROOM = {j(pull)};\n")
print({"faces": len(j(paths)), "blocks": len(j(sides)), "file": os.path.getsize(os.path.join(root, "src/lib/team-look/glyphs.ts"))})
