# The people cut out of the shows' own pictures, and out of a finished season's cast photos, for the front page (docs/PLAN-front-door.md, "The
# front page again"). The same model and edge as Channels' cut-outs (branch hub-finish, scripts/show-cuts.py), which says what this needs.
#   python scripts/front/cut-art.py <name of a picture in .ui-atlas/front2/art, no .jpg> ...      cut/<name>.near.webp, and .far.webp (without them)
#   python scripts/front/cut-art.py --cast=<folder of square photos> ...                          cut/cast/<folder>/<name>.webp
# Writes under .ui-atlas/front2, never committed. Prints where each one's head is, as shares of the picture.
import glob
import json
import os
import sys

import cv2
import numpy as np
import onnxruntime as ort
from PIL import Image, ImageFilter

HERE = os.path.join(os.path.dirname(__file__), "..", "..", ".ui-atlas", "front2")
OUT = os.path.join(HERE, "cut")
have = [p for p in ("CUDAExecutionProvider", "DmlExecutionProvider", "CPUExecutionProvider") if p in ort.get_available_providers()]
session = ort.InferenceSession(os.path.expanduser("~/.rembg/models/birefnet-general/birefnet-general.onnx"), providers=have)


def matte(im):
    a = np.asarray(im.convert("RGB").resize((1024, 1024), Image.LANCZOS)).astype("float32") / 255
    a = ((a - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]).transpose(2, 0, 1)[None].astype("float32")
    out = 1 / (1 + np.exp(-session.run(None, {session.get_inputs()[0].name: a})[0][0, 0].astype("float64")))
    out = np.asarray(Image.fromarray((out * 255).astype("uint8")).resize(im.size, Image.LANCZOS)).astype(float) / 255
    return np.clip((out - 0.25) / 0.6, 0, 1)


def without(im, a):
    keep = 1 - np.asarray(Image.fromarray(((a > 0.03) * 255).astype("uint8")).filter(ImageFilter.MaxFilter(9))).astype(float) / 255
    rgb = np.asarray(im).astype(float)
    out, got = rgb * keep[..., None], keep.copy()
    for s in (4, 10, 24, 60, 140, 320):
        soft, w = cv2.blur(out, (2 * s + 1, 2 * s + 1)), cv2.blur(got, (2 * s + 1, 2 * s + 1))
        fill = (got < 0.5) & (w > 0.04)
        out[fill] = (soft / np.maximum(w, 1e-4)[..., None])[fill]
        got[fill] = 1
    return Image.fromarray(np.clip(out, 0, 255).astype("uint8"))


os.makedirs(OUT, exist_ok=True)
file = os.path.join(OUT, "where.json")
where = json.load(open(file)) if os.path.exists(file) else {}
for one in sys.argv[1:]:
    if one.startswith("--cast="):
        folder = one[7:]
        to = os.path.join(OUT, "cast", os.path.basename(folder.rstrip("/\\")))
        os.makedirs(to, exist_ok=True)
        for f in sorted(glob.glob(folder + "/*.jpg")):
            # (Half a minute each without a graphics card to itself: one made before is kept.)
            if os.path.exists(os.path.join(to, os.path.basename(f)[:-4] + ".webp")):
                continue
            im = Image.open(f).convert("RGB")
            near = im.convert("RGBA")
            near.putalpha(Image.fromarray((matte(im) * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(0.4)))
            near.save(os.path.join(to, os.path.basename(f)[:-4] + ".webp"), quality=82, method=6)
        print(folder, "done")
        continue
    im = Image.open(os.path.join(HERE, "art", one + ".jpg")).convert("RGB")
    im.thumbnail((1920, 1920), Image.LANCZOS)
    a = matte(im)
    h, w = a.shape
    rows = np.where((a > 0.6).sum(axis=1) > w * 0.008)[0]
    cols = np.where((a > 0.6).sum(axis=0) > h * 0.01)[0]
    if not len(rows):
        print(one, "nobody in it")
        continue
    near = im.convert("RGBA")
    near.putalpha(Image.fromarray((a * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(0.6)))
    near.save(os.path.join(OUT, one + ".near.webp"), quality=84, method=4)
    without(im, a).save(os.path.join(OUT, one + ".far.webp"), quality=74, method=4)
    where[one] = {"w": w, "h": h, "left": round(cols[0] / w, 3), "right": round(cols[-1] / w, 3), "top": round(rows[0] / h, 3), "bottom": round(rows[-1] / h, 3)}
    print(one, where[one])
json.dump(where, open(file, "w"), indent=1)
