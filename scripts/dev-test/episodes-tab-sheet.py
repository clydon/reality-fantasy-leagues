# Several of episodes-lab-shots.js's frames side by side in one picture, to look at together (the Episodes tab; real show pictures, so it
# stays in .ui-atlas).
#   python scripts/dev-test/episodes-tab-sheet.py <out.png> [--w=300] [--h=2400] <frame.png>...
import sys
from PIL import Image

args = [a for a in sys.argv[1:] if not a.startswith("--")]
opt = dict(a[2:].split("=") for a in sys.argv[1:] if a.startswith("--"))
w, h = int(opt.get("w", 390)), int(opt.get("h", 0))
ims = []
for f in args[1:]:
    i = Image.open(f).convert("RGB")
    i = i.resize((w, int(i.height * w / i.width)))
    ims.append(i.crop((0, 0, w, min(i.height, h))) if h else i)
sheet = Image.new("RGB", ((w + 12) * len(ims) - 12, max(i.height for i in ims)), "#555")
for k, i in enumerate(ims):
    sheet.paste(i, (k * (w + 12), 0))
sheet.save(args[0])
