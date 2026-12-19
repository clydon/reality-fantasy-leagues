# Dev-only: a contact sheet of walker frames, so a round looks at many frames in one image (each image looked at is relayed to the
# user's phone: fewer is better). Frames side by side in rows, each scaled to a width, its file name under it.
#   python scripts/dev-test/contact-sheet.py <out.png> <frame.png> [<frame.png> ...] [--cols=4] [--width=300]
# Needs Pillow. Writes only <out.png>.
import sys
from PIL import Image, ImageDraw

args = [a for a in sys.argv[1:] if not a.startswith("--")]
opts = dict(a[2:].split("=", 1) for a in sys.argv[1:] if a.startswith("--"))
cols, width = int(opts.get("cols", 4)), int(opts.get("width", 300))
out, frames = args[0], args[1:]
shots = []
for f in frames:
    im = Image.open(f).convert("RGB")
    h = round(im.height * width / im.width)
    shots.append((f.replace("\\", "/").split("/")[-1], im.resize((width, h))))
rows = [shots[i:i + cols] for i in range(0, len(shots), cols)]
label, gap = 22, 8
heights = [max(im.height for _, im in r) + label for r in rows]
sheet = Image.new("RGB", (cols * (width + gap) + gap, sum(heights) + gap * (len(rows) + 1)), (24, 24, 28))
draw = ImageDraw.Draw(sheet)
y = gap
for r, h in zip(rows, heights):
    for i, (name, im) in enumerate(r):
        x = gap + i * (width + gap)
        sheet.paste(im, (x, y))
        draw.text((x + 4, y + im.height + 4), name, fill=(220, 220, 220))
    y += h + gap
sheet.save(out)
print(out)
