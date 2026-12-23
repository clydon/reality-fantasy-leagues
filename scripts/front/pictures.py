# The front page's pictures, cut to the size they're drawn at, from what fetch-art.js and cut-art.py left in .ui-atlas/front2 (never committed).
#   python scripts/front/pictures.py [<show> ...]      (only those, and the casts)
#   python scripts/front/pictures.py --scenes          only the posters that are scenes of their own (SCENES)
#   python scripts/front/pictures.py --tv              the list's posters (seed-shows.js fetched them): <show>.small.webp, a bigger one for a show with no
#                                                      cut-out, a lighter cut-out for a phone (<show>.near.s.webp), and each poster's own light (tv/looks.json)
# Writes .ui-atlas/front2/a: <show>.near.webp (the person alone, to their edges), <show>.far.webp (what's behind, a phone's width of it), <show>.wide.webp
# (all of it), <show>.poster.webp, cast/<season>/<name>.webp; and where.json, each near and far as shares of the whole picture.
import colorsys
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
    "bakeoff": ("bakeoff-b0", (0, 0, 1, 0.6), "bakeoff-p0"),
    "hellskitchen": ("hellskitchen-b2", (0, 0, 1, 1), "hellskitchen-p1"),
    "maskedsinger": ("maskedsinger-b2", (0, 0, 1, 1), "maskedsinger-p4"),
    "pitt": ("pitt-b0", (0, 0, 1, 1), "pitt-p2"),
    "severance": ("severance-b3", (0, 0, 1, 1), "severance-p1"),
    "bear": ("bear-b5", (0, 0, 1, 1), "bear-p2"),
    "whitelotus": ("whitelotus-b4", (0, 0, 1, 1), "whitelotus-p3"),
    "belowdeck": ("belowdeck-p2", (0, 0, 1, 0.64), "belowdeck-p1"),
    "bigbrother": ("bigbrother-b0", (0, 0, 1, 1), "bigbrother-p2"),
    "taskmaster": ("taskmasteruk-b3", (0, 0, 1, 0.72), "taskmasteruk-p0"),
    "dwts": ("dwts-b0", (0, 0, 1, 1), "dwts-p0"),
    "bachelor": ("bachelor-b0", (0, 0, 1, 1), "bachelor-p1"),
    "topchef": ("topchef-b4", (0, 0, 1, 1), "topchef-p3"),
    "amazingrace": ("amazingrace-b5", (0, 0, 1, 1), "amazingrace-p3"),
    "challenge": ("challenge-p0", (0.05, 0.012, 0.95, 0.315), "challenge-p0"),
    "loveisblind": (None, None, "loveisblind-p4"),
    "housewives": (None, None, "housewives-p0"),
}


def light(im):
    """A picture's own light: the strongest colour in it, as a middle one white's read on, a near-black and a pale one."""
    best, most = (0.6, 0.5), 0
    seen = {}
    for r, g, b in im.convert("RGB").resize((60, 60)).getdata():
        h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
        if 0.12 < l < 0.88 and s > 0.25:
            seen[round(h * 18) % 18] = seen.get(round(h * 18) % 18, 0) + s
    if seen:
        k = max(seen, key=seen.get)
        best = (k / 18, 0.72)
    def said(l, s):
        return "#" + "".join(f"{round(v * 255):02x}" for v in colorsys.hls_to_rgb(best[0], l, s))
    return {"c": said(0.4, best[1]), "deep": said(0.06, 0.5), "glow": said(0.78, 0.8)}


if "--tv" in sys.argv:
    looks = {}
    for f in sorted(glob.glob(f"{R}/tv/*.jpg")):
        k = os.path.basename(f)[:-4]
        i = Image.open(f)
        i.draft("RGB", (600, 900))
        i = i.convert("RGB")
        looks[k] = light(i)
        s = i.copy()
        s.thumbnail((210, 330), Image.LANCZOS)
        s.save(f"{A}/{k}.small.webp", quality=62, method=6)
    json.dump(looks, open(f"{R}/tv/looks.json", "w"), indent=1)
    for f in glob.glob(f"{A}/*.near.webp"):
        s = f[:-5] + ".s.webp"
        if os.path.exists(s) and os.path.getsize(s) and os.path.getmtime(s) > os.path.getmtime(f):
            continue
        i = Image.open(f)
        i.resize((round(i.width * 0.78), round(i.height * 0.78)), Image.LANCZOS).save(f[:-5] + ".s.webp", quality=72, method=6)
        print(os.path.basename(f), os.path.getsize(f[:-5] + ".s.webp") // 1024, end="  ")
    sys.exit()
# One picture of it all, for a phone's "Every moment scores itself": a poster from under its logo down, its sky drawn on up behind the words, so whoever's on it
# has their head just under them. The poster, from what share of it down, how much more sky, and which share of its width.
SCENES = {"belowdeck": ("tv/belowdeck.jpg", 0.345, 0.136, (0.323, 1))}
for k, (src, top, sky, (x0, x1)) in SCENES.items():
    p = Image.open(f"{R}/{src}").convert("RGB")
    w, h = p.size
    x0, x1 = round(w * x0), round(w * x1)
    rest = p.crop((x0, round(h * top), x1, h))
    more = p.crop((x0, round(h * top), x1, round(h * (top + 0.02)))).resize((x1 - x0, round(h * sky)), Image.BICUBIC)
    s = Image.new("RGB", (x1 - x0, more.height + rest.height))
    s.paste(more, (0, 0))
    s.paste(rest, (0, more.height))
    s.resize((round(s.width * 1080 / s.height), 1080), Image.LANCZOS).save(f"{A}/{k}.scene.webp", quality=72, method=6)
if "--scenes" in sys.argv:
    sys.exit()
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
    if k == "amazingrace":
        # (The show's own title, big and black beside them: the sky that's to their right, the other way round, over all of it.)
        fw, fh = far.size
        sky = far.crop((round(fw * 0.8), 0, fw, fh)).transpose(Image.FLIP_LEFT_RIGHT).resize((round(fw * 0.82), fh), Image.LANCZOS)
        mask = Image.linear_gradient("L").rotate(-90).resize((round(fw * 0.06), fh))
        whole = Image.new("L", sky.size, 255)
        whole.paste(mask, (sky.width - mask.width, 0))
        far.paste(sky, (0, 0), whole)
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
