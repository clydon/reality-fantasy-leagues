# Dev-only: the Episodes round's frames side by side, to look at (python scripts/dev-test/episodes-lab-sheet.py <dir> <out.png> a b c).
import sys
from PIL import Image
d, out, names = sys.argv[1], sys.argv[2], sys.argv[3:]
ims = [Image.open(f"{d}/{n}.png").convert("RGB") for n in names]
h = min(2400, max(i.height for i in ims))
sheet = Image.new("RGB", (sum(i.width for i in ims) + 16 * len(ims), h), "white")
x = 0
for i in ims:
    sheet.paste(i.crop((0, 0, i.width, min(h, i.height))), (x, 0))
    x += i.width + 16
sheet.thumbnail((2000, 1900))
sheet.save(out)
