# The front page's pictures, cut to the size they're drawn at, from what fetch-art.js and cut-art.py left in .ui-atlas/front2 (never committed).
#   python scripts/front/pictures.py [<show> ...]      (only those, and the casts)
# Writes .ui-atlas/front2/a: <show>.near.webp (the person alone, to their edges), <show>.far.webp (what's behind, a phone's width of it), <show>.wide.webp
# (all of it), <show>.poster.webp, cast/<season>/<name>.webp; and where.json, each near and far as shares of the whole picture.
import glob
import json
import os
import sys

from PIL import Image

R = os.path.join(os.path.dirname(__file__), "..", "..", ".ui-atlas", "front2")
A = os.path.join(R, "a")
os.makedirs(os.path.join(A, "cast"), exist_ok=True)
# The picture, the part of it that's used (left, top, right, bottom as shares), and its poster.
SHOWS = {
    "survivor": ("survivor-b3", (0, 0, 1, 1), "survivor-p0"),
    "loveisland": ("loveisland-p2", (0, 0.2, 1, 1), "loveisland-p0"),
    "dragrace": ("dragrace-p0", (0, 0.165, 1, 0.72), "dragrace-p1"),
    "traitors": ("traitors-b0", (0, 0, 1, 1), "traitors-p1"),
    "bakeoff": ("bakeoff-b4", (0, 0, 1, 1), "bakeoff-p2"),
    "severance": ("severance-b3", (0, 0, 1, 1), "severance-p1"),
    "bear": ("bear-b5", (0, 0, 1, 1), "bear-p2"),
    "whitelotus": ("whitelotus-b4", (0, 0, 1, 1), "whitelotus-p3"),
    "belowdeck": ("belowdeck-p2", (0, 0, 1, 0.64), "belowdeck-p1"),
    "bigbrother": ("bigbrother-b0", (0, 0, 1, 1), "bigbrother-p2"),
    "taskmaster": ("taskmaster-b1", (0, 0, 1, 1), "taskmaster-p0"),
    "dwts": ("dwts-b2", (0, 0, 1, 1), "dwts-p2"),
    "bachelor": ("bachelor-b0", (0, 0, 1, 1), "bachelor-p1"),
    "topchef": ("topchef-b4", (0, 0, 1, 1), "topchef-p3"),
    "amazingrace": ("amazingrace-b5", (0, 0, 1, 1), "amazingrace-p3"),
    "challenge": (None, None, "challenge-p3"),
    "loveisblind": (None, None, "loveisblind-p4"),
    "housewives": (None, None, "housewives-p0"),
}
where = {}
ONLY = sys.argv[1:]
if ONLY:
    where = json.load(open(f"{A}/where.json"))
for k, (src, box, poster) in SHOWS.items():
    if ONLY and k not in ONLY:
        continue
    p = Image.open(f"{R}/art/{poster}.jpg").convert("RGB")
    p = p.resize((360, round(360 * p.height / p.width)), Image.LANCZOS)
    p.save(f"{A}/{k}.poster.webp", quality=74, method=6)
    if not src:
        continue
    near, far = Image.open(f"{R}/cut/{src}.near.webp").convert("RGBA"), Image.open(f"{R}/cut/{src}.far.webp").convert("RGB")
    w, h = near.size
    b = (round(box[0] * w), round(box[1] * h), round(box[2] * w), round(box[3] * h))
    near, far = near.crop(b), far.crop(b)
    if k == "loveisland":
        # (Its poster's logo, over their head: the sky that's under it instead.)
        far.paste(far.crop((0, round(far.height * 0.13), far.width, round(far.height * 0.17))).resize((far.width, round(far.height * 0.14)), Image.LANCZOS), (0, 0))
    s = 1080 / near.height
    near, far = (i.resize((round(i.width * s), 1080), Image.LANCZOS) for i in (near, far))
    w, h = near.size
    e = near.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox()
    e = (max(0, e[0] - 4), max(0, e[1] - 4), min(w, e[2] + 4), h)
    near.crop(e).save(f"{A}/{k}.near.webp", quality=80, method=6)
    mid = (e[0] + e[2]) / 2
    half = min(w, 820) / 2
    left = max(0, min(w - 2 * half, mid - half))
    far.crop((round(left), 0, round(left + 2 * half), h)).resize((round(half * 1.2), round(h * 0.6)), Image.LANCZOS).save(f"{A}/{k}.far.webp", quality=62, method=6)
    far.save(f"{A}/{k}.wide.webp", quality=66, method=6)
    where[k] = {"w": w, "h": h, "near": [round(e[0] / w, 4), round(e[1] / h, 4), round((e[2] - e[0]) / w, 4), round((e[3] - e[1]) / h, 4)], "far": [round(left / w, 4), round(2 * half / w, 4)]}
for f in glob.glob(f"{R}/cut/cast/*/*.webp"):
    season, name = os.path.basename(os.path.dirname(f)), os.path.basename(f)
    os.makedirs(f"{A}/cast/{season}", exist_ok=True)
    Image.open(f).convert("RGBA").resize((300, 300), Image.LANCZOS).save(f"{A}/cast/{season}/{name}", quality=78, method=6)
json.dump(where, open(f"{A}/where.json", "w"), indent=1)
for f in sorted(glob.glob(A + "/*.webp")):
    print(os.path.basename(f), os.path.getsize(f) // 1024, end="  ")
print("\ncast", len(glob.glob(A + "/cast/*/*.webp")))
