# Dev-only: Castaways' Stats beside its approved frames (docs/PLAN-every-stat.md): for each name, the design round's frame on top and the
# real page's under it, on one sheet. The real ones are episodes-lab-shots.js's (--set=real), the approved ones the design round's, shot from
# its lab before that went (2026-12-23); both stay in .ui-atlas.
#
#   python scripts/dev-test/every-stat-sheet.py complete s-home v-totals p-devin [--out=.ui-atlas/es/sheet.png] [--width=390]
import os
import sys

from PIL import Image

args = [a for a in sys.argv[1:] if not a.startswith("--")]
opts = dict(a[2:].split("=", 1) for a in sys.argv[1:] if a.startswith("--"))
stage, names = args[0], args[1:]
width, gap = int(opts.get("width", 390)), 12
rows = [os.path.join(".ui-atlas", "every-stat", d, stage) for d in ("shots", "real")]


def shot(folder, name):
    file = os.path.join(folder, name + ".png")
    if not os.path.exists(file):
        return Image.new("RGB", (width, 200), (60, 20, 20))
    im = Image.open(file).convert("RGB")
    return im.resize((width, round(im.height * width / im.width)))


grid = [[shot(folder, n) for n in names] for folder in rows]
heights = [max(i.height for i in r) for r in grid]
sheet = Image.new("RGB", ((width + gap) * len(names), sum(heights) + gap), (110, 110, 110))
y = 0
for r, h in zip(grid, heights):
    for k, im in enumerate(r):
        sheet.paste(im, (k * (width + gap), y))
    y += h + gap
out = opts.get("out", os.path.join(".ui-atlas", "es", "sheet.png"))
sheet.save(out)
print(out)
