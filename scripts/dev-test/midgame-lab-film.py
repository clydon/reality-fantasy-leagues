"""Dev-only: midgame-lab-film.js's frames as one looping WebP a film, each frame held for its real time.
   python scripts/dev-test/midgame-lab-film.py <film dir> <out.webp> [--top=0 --bottom=844] [--from=0 --to=99] (px and s, at 390 wide)"""
import json, sys, os
from PIL import Image

args = [a for a in sys.argv[1:] if not a.startswith("--")]
opt = {a[2:].split("=")[0]: float(a.split("=")[1]) for a in sys.argv[1:] if a.startswith("--")}
d, out = args
j = json.load(open(os.path.join(d, "frames.json")))
fr = j["frames"]
t0 = fr[0]["t"]
ims, ms = [], []
last = None
for i, f in enumerate(fr):
    t = f["t"] - t0
    if t < opt.get("from", 0) or t > opt.get("to", 999):
        continue
    nxt = fr[i + 1]["t"] if i + 1 < len(fr) else j["end"]
    # 30 a second at most: closer frames give their time to the one kept.
    if last is not None and t - last < 0.03:
        ms[-1] += int((nxt - f["t"]) * 1000)
        continue
    im = Image.open(os.path.join(d, f["n"])).convert("RGB")
    k = im.width / 390
    im = im.crop((0, int(opt.get("top", 0) * k), im.width, int(opt.get("bottom", 844) * k)))
    im = im.resize((520, round(im.height * 520 / im.width)), Image.LANCZOS)
    ims.append(im)
    ms.append(max(20, int((nxt - f["t"]) * 1000)))
    last = t
ms[-1] = 1800
ims[0].save(out, save_all=True, append_images=ims[1:], duration=ms, loop=0, quality=72, method=4)
print(out, len(ims), "frames", round(sum(ms) / 1000, 1), "s", os.path.getsize(out) // 1024, "KB")
