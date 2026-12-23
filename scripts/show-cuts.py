# The person cut out of each show's header picture (scripts/show-cuts.js runs this; docs/PLAN-hub.md, slice 6). Reads a JSON list on stdin,
# [{"id", "name", "file"}], and prints one, [{"id", "x", "top", "crowd", "cover"} or {"id", "none": why}]; the pictures go beside each file:
#   <file>.near.webp   the person alone, clear everywhere else
#   <file>.far.webp    what's behind them filled in from what's round it, clear past their edge: laid over the picture it takes them out of it
# Both are as big as the picture itself, so one place on the page is right for all three.
#
# Needs numpy, opencv-python, pillow and onnxruntime (any flavour), and BiRefNet as rembg downloads it
# (~/.rembg/models/birefnet-general/birefnet-general.onnx, 930 MB; --model=<file> for another). A few seconds a picture on a graphics card.
import json
import os
import sys

import cv2
import numpy as np
import onnxruntime as ort
from PIL import Image, ImageFilter

arg = dict(a.lstrip("-").split("=", 1) for a in sys.argv[1:] if "=" in a)
MODEL = arg.get("model") or os.path.expanduser("~/.rembg/models/birefnet-general/birefnet-general.onnx")

# How the page sets it (src/new/hub/channels/stage.tsx): the picture 1.2 of 640 px tall, what matters at 52% of a 390 px phone; the name from
# 88 px down, 16 px in on either side, "The" small above it; their head from three tenths of the way down its letters.
H, PHONE, SIDE, NAME, THE = 640 * 1.2, 390, 16, 88, 24
DOWN = 0.3


def matte(session, im):
    a = np.asarray(im.resize((1024, 1024), Image.LANCZOS)).astype("float32") / 255
    a = ((a - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]).transpose(2, 0, 1)[None].astype("float32")
    out = session.run(None, {session.get_inputs()[0].name: a})[0][0, 0].astype("float64")
    out = 1 / (1 + np.exp(-out))
    return np.asarray(Image.fromarray((out * 255).astype("uint8")).resize(im.size, Image.LANCZOS)).astype(float) / 255


def without(im, a):
    """The picture with the person filled in from their surroundings, coarse to fine: soft, and only ever seen at their edge."""
    keep = 1 - np.asarray(Image.fromarray(((a > 0.03) * 255).astype("uint8")).filter(ImageFilter.MaxFilter(9))).astype(float) / 255
    rgb = np.asarray(im).astype(float)
    out, have = rgb * keep[..., None], keep.copy()
    for s in (4, 10, 24, 60, 140, 320):
        soft, w = cv2.blur(out, (2 * s + 1, 2 * s + 1)), cv2.blur(have, (2 * s + 1, 2 * s + 1))
        fill = (have < 0.5) & (w > 0.04)
        out[fill] = (soft / np.maximum(w, 1e-4)[..., None])[fill]
        have[fill] = 1
    return Image.fromarray(np.clip(out, 0, 255).astype("uint8"))


def hides(a, name, x, top):
    """How much of the name's letters they'd stand in front of, 0 to 1."""
    h, w = a.shape
    the = name.startswith("The ")
    word = name[4 if the else 0 :]
    size = min(118, (PHONE - 2 * SIDE) / (len(word) * 0.47))
    line = size * 0.84
    first = NAME + (THE if the else 0)
    wide, W = min(PHONE - 2 * SIDE, len(word) * 0.47 * size), H * w / h
    left = min(0, max(PHONE - W, 0.52 * PHONE - x * W))
    y = first + DOWN * line - top * H
    row = lambda v: int(max(0, min(h, (v - y) / H * h)))
    col = lambda v: int(max(0, min(w, (v - left) / W * w)))
    letters = [first + line * 0.1, first + line * 0.95]
    box = a[row(letters[0]) : row(letters[1]), col(SIDE) : col(SIDE + wide)]
    return float((box > 0.5).sum()) / max(1.0, (letters[1] - letters[0]) / H * h * (wide / W * w))


def cut(session, one):
    im = Image.open(one["file"]).convert("RGB")
    a = np.clip((matte(session, im) - 0.25) / 0.6, 0, 1)
    h, w = a.shape
    solid = a > 0.6
    rows = np.where(solid.sum(axis=1) > w * 0.008)[0]
    if solid.mean() < 0.015 or not len(rows):
        return {"none": "nobody in it"}
    top = int(rows[0])
    head = a[top : top + int(h * 0.09)]
    x = float((head.sum(axis=0) * np.arange(w)).sum() / head.sum())
    # A crowd (the whole round table) has no one head: its middle.
    cols = np.where(solid.sum(axis=0) > h * 0.02)[0]
    crowd = bool(cols[-1] - cols[0] > w * 0.7)
    if crowd:
        x = float(cols[0] + cols[-1]) / 2
    x, top = x / w, top / h
    where = {"x": round(x, 3), "top": round(top, 3), "crowd": crowd, "cover": round(hides(a, one["name"], x, top), 2)}
    if crowd:
        return where
    near = im.convert("RGBA")
    near.putalpha(Image.fromarray((a * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(0.6)))
    near.save(one["file"] + ".near.webp", quality=84, method=6)
    far = without(im, a).convert("RGBA")
    far.putalpha(Image.fromarray(((a > 0.02) * 255).astype("uint8")).filter(ImageFilter.MaxFilter(13)).filter(ImageFilter.GaussianBlur(3)))
    far.save(one["file"] + ".far.webp", quality=72, method=6)
    return where


todo = json.load(sys.stdin)
have = [p for p in ("CUDAExecutionProvider", "DmlExecutionProvider", "CPUExecutionProvider") if p in ort.get_available_providers()]
session = ort.InferenceSession(MODEL, providers=have)
out = []
for one in todo:
    try:
        out.append({"id": one["id"], **cut(session, one)})
    except Exception as e:
        out.append({"id": one["id"], "none": f"{type(e).__name__}: {e}"[:200]})
print(json.dumps(out))
