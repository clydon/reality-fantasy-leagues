# Dev-only: the hub stage's films (hub-j-shots.js film): a folder of screencast frames, each with its time, as a 60 frames a second H.264
# mp4 at the frames' own size, and stills pulled from it at the times asked, for review. Needs OpenCV (its Windows encoder).
#   python scripts/dev-test/hub-j-film.py <folder> <out.mp4> [0.1,0.5,...]
import os
import sys

import cv2

folder, out = sys.argv[1], sys.argv[2]
at = [float(x) for x in sys.argv[3].split(",")] if len(sys.argv) > 3 and sys.argv[3] else []
rows = [r.split(" ", 1) for r in open(os.path.join(folder, "frames.txt"), encoding="utf-8").read().splitlines() if r]
times = [float(t) for t, _ in rows]
FPS = 60
first = cv2.imread(os.path.join(folder, rows[0][1]))
h, w = first.shape[:2]
w, h = w // 2 * 2, h // 2 * 2
film = cv2.VideoWriter(out, cv2.CAP_MSMF, cv2.VideoWriter_fourcc(*"avc1"), FPS, (w, h))
film.set(cv2.VIDEOWRITER_PROP_QUALITY, 90)
stills = os.path.join(os.path.dirname(out), "frames")
os.makedirs(stills, exist_ok=True)
name = os.path.splitext(os.path.basename(out))[0]
i, shown, wanted = 0, first, sorted(at)
for f in range(int((times[-1] - times[0]) * FPS)):
    t = f / FPS
    moved = False
    while i + 1 < len(rows) - 1 and times[i + 1] - times[0] <= t:
        i += 1
        moved = True
    if moved:
        shown = cv2.imread(os.path.join(folder, rows[i][1]))
    film.write(shown[:h, :w])
    while wanted and t >= wanted[0]:
        cv2.imwrite(os.path.join(stills, f"{name}-{wanted.pop(0)}.png"), shown)
film.release()
print(f"{os.path.basename(out)}: {w}x{h}, {times[-1] - times[0]:.1f}s, {os.path.getsize(out) // 1024} KB")
