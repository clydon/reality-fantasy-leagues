# Dev-only: the mock's frame beside the build's render, one labelled image per pair, for "build to the mock" (DESIGN-PROCESS.md)
# and a screenshot story's "mock beside the build". Reads <mock>/<id>.jpg (story-mock.js's frames) and <after>/<id>.jpg
# (story-create-sheet.js's or any story script's), writes <out>/<mock id>.jpg. Needs Pillow; touches nothing else.
#
#   python scripts/dev-test/story-pairs.py --mock=.ui-atlas/stories/create-watch/mock --after=.ui-atlas/stories/create-watch/after \
#     --out=.ui-atlas/stories/create-watch/pairs c-menu=c1-menu c-ou=c2-ou c-own=c7-own-ou c-card=c8-card
#
# Each pair is <mock id>=<build id>; add .full to either side for its whole-sheet shot (c-own.full=c7-own-ou.full).
import os
import sys
from PIL import Image, ImageDraw, ImageFont

opts = {k[2:]: v for k, v in (a.split("=", 1) for a in sys.argv[1:] if a.startswith("--"))}
pairs = [a.split("=", 1) for a in sys.argv[1:] if not a.startswith("--")]
if not pairs or not {"mock", "after", "out"} <= opts.keys():
    sys.exit(__doc__ or "usage: --mock= --after= --out= <mock id>=<build id> ...")
os.makedirs(opts["out"], exist_ok=True)
try:
    font = ImageFont.truetype("arialbd.ttf", 26)
except OSError:
    font = ImageFont.load_default()
for m, b in pairs:
    a = Image.open(os.path.join(opts["mock"], m + ".jpg")).convert("RGB")
    c = Image.open(os.path.join(opts["after"], b + ".jpg")).convert("RGB")
    out = Image.new("RGB", (a.width + c.width + 30, max(a.height, c.height) + 50), (11, 10, 15))
    out.paste(a, (0, 50))
    out.paste(c, (a.width + 30, 50))
    d = ImageDraw.Draw(out)
    d.text((10, 10), f"MOCK {m}", fill=(244, 242, 248), font=font)
    d.text((a.width + 40, 10), f"BUILD {b}", fill=(255, 197, 49), font=font)
    out.save(os.path.join(opts["out"], m + ".jpg"), quality=85)
    print("PAIR", m, "beside", b)
