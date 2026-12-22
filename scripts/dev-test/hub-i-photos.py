# Dev-only: the hub round's phone photos (pass B, "With real photos": docs/design-round/hub-i-shape.md). Takes free stock portraits
# (StockSnap, CC0) and makes each what a couch would really have: the picture as a phone took it, then three squares of it:
#   <who>-middle.jpg   the middle square, 256 by 256, JPEG 85: what the app keeps today (src/new/settings/sheets.tsx squarePicture)
#   <who>-face.jpg     the square around the face, 400 by 400: what a "move and zoom" step at upload would keep
#   <who>-lit.jpg      that square, lifted if it was taken in the dark (light(), a few lines a canvas can do at upload)
# The stock files are named by their StockSnap code in .ui-atlas/hub-i/stock; everything stays in .ui-atlas and is never committed.
#   python scripts/dev-test/hub-i-photos.py            (then hub-i-world.js up --stage=A --photos=riley:sun-middle,casey:dark-middle)
# Needs Pillow and numpy.
import os
import numpy as np
from PIL import Image, ImageFilter

STOCK, OUT = ".ui-atlas/hub-i/stock", ".ui-atlas/hub-i/photos"
rng = np.random.default_rng(7)


def sun(im):
    """Straight into the sun: washed out, the bright parts gone."""
    a = np.asarray(im).astype(float) / 255
    a = np.clip(a * 1.12 + 0.03, 0, 1)
    return Image.fromarray((a * 255).astype("uint8"))


def dark(im):
    """A living room at night: a warm lamp, not enough light, a phone's noise and a hand that moved."""
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(1.6))).astype(float) / 255
    h, w = a.shape[:2]
    y, x = np.mgrid[0:h, 0:w]
    lamp = np.exp(-(((x / w - 0.93) / 0.42) ** 2 + ((y / h - 0.2) / 0.75) ** 2))[..., None]
    a = (a**1.4) * (0.17 + 0.42 * lamp) * np.array([1.25, 0.88, 0.55])
    a += rng.normal(0, 0.022, a.shape)
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype("uint8"))


def light(im):
    """A picture taken in the dark, lifted: only one whose brightest parts are dark, by those parts and never by the face (a face's own
    tone is theirs), at most two and a half times, with some of the lamp's orange out. Any other picture is left as it is."""
    a = np.asarray(im.filter(ImageFilter.MedianFilter(3))).astype(float) / 255
    hi = float(np.percentile(a @ (0.299, 0.587, 0.114), 98))
    if hi >= 0.6:
        return im
    a = a * min(2.5, 0.78 / hi)
    cast = a.reshape(-1, 3).mean(0)
    a = a * (cast.mean() / np.maximum(cast, 0.02)) ** 0.4
    return Image.fromarray((np.clip(a, 0, 1) ** 0.92 * 255).astype("uint8"))


# who: the stock file, what the phone did to it, and the face's middle and the square around it (parts of the width)
PHOTOS = {
    "sun": ("W8I8JNL7W5", sun, (0.645, 0.165), 0.36),
    "dark": ("AKEYPJPHA9", dark, (0.64, 0.21), 0.27),
    "good": ("CACAIXFZ2V", None, (0.47, 0.37), 0.66),
    "porch": ("Z3NKIVAMLT", None, (0.47, 0.3), 0.7),
    "you": ("7BQNRHB6EX", None, (0.4, 0.165), 0.31),
}

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for name, (code, taken, (fx, fy), side) in PHOTOS.items():
        im = Image.open(f"{STOCK}/{code}.jpg").convert("RGB")
        if taken:
            im = taken(im)
        w, h = im.size
        im.save(f"{OUT}/{name}.jpg", quality=88)
        s = min(w, h)
        im.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s)).resize((256, 256), Image.BICUBIC).save(f"{OUT}/{name}-middle.jpg", quality=85)
        s = int(side * w)
        x, y = (int(min(max(0, c * w - s / 2), d - s)) for c, d in ((fx, w), (fy, h)))
        face = im.crop((x, y, x + s, y + s)).resize((400, 400), Image.BICUBIC)
        face.save(f"{OUT}/{name}-face.jpg", quality=85)
        light(face).save(f"{OUT}/{name}-lit.jpg", quality=85)
        print(name, w, h, "face square", s, [os.path.getsize(f"{OUT}/{name}-{k}.jpg") for k in ("middle", "face", "lit")])
