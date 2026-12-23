# The faces in the front page's games: a season's own cast photos, each in its frame (no cutting). One at a time, and small.
#   python scripts/front/casts.py
# Reads .ui-atlas/front2/casts.json, { "<show's key>-<season>": [{ "name", "photo_url" }] }, made from the show library's cast (an address, or a file under
# public/). Writes .ui-atlas/front2/a/cast/<show's key>-<season>/<n>.webp, twelve of each, never committed. seed-shows.js puts them on that season in the list.
import io
import json
import os
import urllib.request

from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
MADE = os.path.join(ROOT, ".ui-atlas", "front2")
W, H = 210, 248


def get(url):
    if not url.startswith("http"):
        return Image.open(os.path.join(ROOT, "public", url.lstrip("/")))
    q = urllib.request.Request(url.replace("/t/p/w185/", "/t/p/w342/"), headers={"user-agent": "Mozilla/5.0"})
    return Image.open(io.BytesIO(urllib.request.urlopen(q, timeout=30).read()))


for key, cast in json.load(open(os.path.join(MADE, "casts.json"), encoding="utf-8")).items():
    to = os.path.join(MADE, "a", "cast", key)
    os.makedirs(to, exist_ok=True)
    n = 0
    for c in cast:
        if n == 12:
            break
        out = os.path.join(to, f"{n}.webp")
        if not os.path.exists(out):
            try:
                i = get(c["photo_url"]).convert("RGB")
            except Exception as e:
                print(key, c["name"], e)
                continue
            # All of them, head to foot: only their head and shoulders.
            if i.height / i.width > 1.45:
                i = i.crop((round(i.width * 0.22), round(i.height * 0.04), round(i.width * 0.78), round(i.height * 0.48)))
            # Their face is in the top of it: a tall one's foot goes, a wide one's sides.
            s = max(W / i.width, H / i.height)
            i = i.resize((round(i.width * s), round(i.height * s)), Image.LANCZOS)
            left, top = (i.width - W) // 2, round((i.height - H) * 0.12)
            i.crop((left, top, left + W, top + H)).save(out, quality=74, method=4)
        n += 1
    print(key, n)
