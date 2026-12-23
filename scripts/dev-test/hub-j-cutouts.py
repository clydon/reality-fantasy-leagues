# Dev-only: a show's figure cut out of its own backdrop, for the hub stage's depth (round 3, pass B; docs/design-round/hub-j-shape.md):
# the title goes between the picture and the person in it. Takes the backdrops in .ui-atlas/hub-j/art (<slug>-back.jpg) and their mattes
# (<slug>-back-matte-<model>.png, from rembg), writes public/test-art/hub-j/<slug>.webp (the figure alone, clear everywhere else),
# <slug>-far.webp (the picture with the figure filled in from what's round it, so the two can move apart without a double) and cuts.json:
# where the figure stands (its head's middle across, its top), as shares of the picture, and whether it's a crowd. Nothing is committed.
#   python scripts/dev-test/hub-j-cutouts.py [slug=model ...]     which matte a show takes (default: biref, else isnet; none: no cutout)
import json
import os
import sys

import cv2
import numpy as np
from PIL import Image, ImageFilter

ART, OUT = ".ui-atlas/hub-j/art", "public/test-art/hub-j"
os.makedirs(OUT, exist_ok=True)
pick = dict(a.split("=") for a in sys.argv[1:])
cuts = {}


def without(im, a):
    """The picture with its figure filled in from its surroundings, coarse to fine: soft, and only ever seen at the figure's edge."""
    keep = 1 - np.asarray(Image.fromarray(((a > 0.03) * 255).astype("uint8")).filter(ImageFilter.MaxFilter(9))).astype(float) / 255
    rgb = np.asarray(im).astype(float)
    out, have = rgb * keep[..., None], keep.copy()
    for s in (4, 10, 24, 60, 140):
        soft, w = cv2.blur(out, (2 * s + 1, 2 * s + 1)), cv2.blur(have, (2 * s + 1, 2 * s + 1))
        fill = (have < 0.5) & (w > 0.04)
        out[fill] = (soft / np.maximum(w, 1e-4)[..., None])[fill]
        have[fill] = 1
    return Image.fromarray(np.clip(out, 0, 255).astype("uint8"))

for f in sorted(os.listdir(ART)):
    if not f.endswith("-back.jpg"):
        continue
    slug = f[: -len("-back.jpg")]
    model = pick.get(slug) or next((m for m in ("biref", "isnet") if os.path.exists(f"{ART}/{slug}-back-matte-{m}.png")), None)
    if not model or model == "none":
        continue
    im = Image.open(f"{ART}/{f}").convert("RGB")
    a = np.asarray(Image.open(f"{ART}/{slug}-back-matte-{model}.png").convert("L").resize(im.size)).astype(float) / 255
    a = np.clip((a - 0.25) / 0.6, 0, 1)
    h, w = a.shape
    top = int(np.where((a > 0.6).sum(axis=1) > w * 0.008)[0][0])
    head = a[top : top + int(h * 0.09)]
    x = float((head.sum(axis=0) * np.arange(w)).sum() / head.sum())
    # A crowd (Traitors: the whole round table) has no one head: its middle.
    cols = np.where((a > 0.6).sum(axis=0) > h * 0.02)[0]
    crowd = bool(cols[-1] - cols[0] > w * 0.7)
    if crowd:
        x = float(cols[0] + cols[-1]) / 2
    out = im.convert("RGBA")
    out.putalpha(Image.fromarray((a * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(0.6)))
    out.save(f"{OUT}/{slug}.webp", quality=84)
    # How much of the name's own width the figure would hide, where the hub sets it (1.2 of 640 px tall, 26 px under the head's top, 76 px
    # of letters, 358 px across the phone): past a quarter the name can't be read, and it stands in front instead.
    H = 640 * 1.2
    W = H * 16 / 9
    left = min(0, max(390 - W, 0.52 * 390 - x / w * W))
    t0 = max(86, -14 + top / h * H + 26)
    band = a[int((t0 + 14 + 14) / H * h) : int((t0 + 14 + 80) / H * h), int((16 - left) / W * w) : int((374 - left) / W * w)]
    cover = float((band > 0.5).mean())
    cuts[slug] = {"src": f"/test-art/hub-j/{slug}.webp", "x": round(x / w, 3), "top": round(top / h, 3), "crowd": crowd, "cover": round(cover, 2), "far": f"/test-art/hub-j/{slug}-far.webp"}
    without(im, a).save(f"{OUT}/{slug}-far.webp", quality=82)
    print(slug, model, cuts[slug], os.path.getsize(f"{OUT}/{slug}.webp") // 1024, "KB")
json.dump(cuts, open(f"{OUT}/cuts.json", "w"))
