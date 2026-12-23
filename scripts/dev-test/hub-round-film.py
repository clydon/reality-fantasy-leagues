"""A film's frames (play-lab-shots.js --film), into looping animated .webp files (one a clip), each frame shown for its real time.
Run: python scripts/dev-test/hub-round-film.py <film dir> [--width=390] [--fps=24] [--quality=72] [--hold=1200]
--hold: how long the last frame stays before the loop starts again (ms)."""
import json
import os
import sys
from PIL import Image

root = sys.argv[1]
opt = {a.split('=', 1)[0][2:]: a.split('=', 1)[1] for a in sys.argv[2:] if a.startswith('--')}
width, fps, quality, hold = int(opt.get('width', 390)), int(opt.get('fps', 24)), int(opt.get('quality', 72)), int(opt.get('hold', 1200))
only = opt.get('only')
for name in sorted(os.listdir(root)):
    d = os.path.join(root, name)
    if not os.path.isdir(d) or (only and only not in name):
        continue
    took = json.load(open(os.path.join(d, 'times.json')))
    times = took['times']
    if not times:
        continue
    # An opening starts where the page is up, never on the blank before it.
    start = next((i for i, x in enumerate(times) if x >= (took['start'] or 0)), 0)
    keep, durs, t = [], [], times[start]
    step = 1.0 / fps
    i = start
    end = times[-1]
    while t <= end:
        while i + 1 < len(times) and times[i + 1] <= t:
            i += 1
        if keep and keep[-1] == i:
            durs[-1] += step
        else:
            keep.append(i)
            durs.append(step)
        t += step
    ims = []
    for k in keep:
        im = Image.open(os.path.join(d, f'{k:04d}.jpg')).convert('RGB')
        ims.append(im.resize((width, round(im.height * width / im.width)), Image.LANCZOS))
    ds = [round(x * 1000) for x in durs]
    ds[-1] += hold
    out = os.path.join(root, name + '.webp')
    ims[0].save(out, save_all=True, append_images=ims[1:], duration=ds, loop=0, quality=quality, method=4)
    print(name, len(ims), 'frames', sum(ds), 'ms', os.path.getsize(out) // 1024, 'KB')
