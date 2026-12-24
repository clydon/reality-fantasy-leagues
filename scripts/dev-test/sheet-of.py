# Dev-only: several frames side by side in one picture, to look them over at once.
#   python scripts/dev-test/sheet-of.py <out.png> <frame.png> [<frame.png> ...] [--h=844]
import sys
from PIL import Image
a = [x for x in sys.argv[1:] if not x.startswith("--")]
h = int(next((x[4:] for x in sys.argv if x.startswith("--h=")), 844))
ims = [Image.open(f).convert("RGB") for f in a[1:]]
ims = [i.resize((round(i.width * h / i.height), h)) for i in ims]
sheet = Image.new("RGB", (sum(i.width + 10 for i in ims), h), "white")
x = 0
for i in ims:
    sheet.paste(i, (x, 0))
    x += i.width + 10
sheet.save(a[0])
