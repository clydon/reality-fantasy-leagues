# The person cut out of one show's header picture (scripts/show-cuts.js runs this, once a picture; docs/PLAN-hub.md, slice 6). Reads JSON on
# stdin, {"id", "name", "file"}, and prints {"id", "x", "top", "crowd", "cover"} or {"id", "none": why}; the pictures go beside the file:
#   <file>.near.webp   the person alone, clear everywhere else
#   <file>.far.webp    what's behind them filled in from what's round it, clear past their edge: laid over the picture it takes them out of it
#   <file>.matte.png   who the model saw, kept so that anything measured from it can be measured again without the model
# The first two are as big as the picture itself, so one place on the page is right for all three.
#
# What it takes: 6.7 GB at its peak for one picture (measured 2026-12-23, whatever the picture's size: the model always sees 1024 by 1024), about a
# minute and a half, one thread, on the processor. It can't be made smaller: this model's last layers look up millions of places in the picture, and
# the file it comes in writes every lookup out as a list. Left to itself it took 14 and 28 GB and the PC stopped other programs, and on the graphics
# card it ran that out too. So it's held here (Windows): no more than MOST in all, or it stops; no more than REAL of the PC's real memory, so what it
# pushes out to disk is its own; and it doesn't start without twice each free. `--need` says all that and stops.
#
# Needs numpy, opencv-python, pillow and onnxruntime, and BiRefNet as rembg downloads it (~/.rembg/models/birefnet-general/birefnet-general.onnx,
# 930 MB; --model=<file> for another).
import ctypes
import json
import os
import sys

MOST, REAL = 7.5, 2.0


def free():
    """Free: real memory, and room for more in all (GB); None where this can't say."""
    if os.name != "nt":
        return None

    class Status(ctypes.Structure):
        _fields_ = [("size", ctypes.c_ulong), ("load", ctypes.c_ulong)] + [(k, ctypes.c_ulonglong) for k in ("real", "real_free", "all", "all_free", "v", "v_free", "x")]

    s = Status(size=ctypes.sizeof(Status))
    ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(s))
    return s.real_free / 2**30, s.all_free / 2**30


def hold():
    """This process held to MOST and REAL, before anything big is loaded."""
    from ctypes import wintypes as w

    k = ctypes.WinDLL("kernel32", use_last_error=True)

    class Basic(ctypes.Structure):
        _fields_ = [("a", ctypes.c_int64), ("b", ctypes.c_int64), ("flags", w.DWORD), ("lo", ctypes.c_size_t), ("hi", ctypes.c_size_t), ("n", w.DWORD), ("mask", ctypes.c_size_t), ("p", w.DWORD), ("s", w.DWORD)]

    class Limits(ctypes.Structure):
        _fields_ = [("basic", Basic), ("io", ctypes.c_uint64 * 6), ("process", ctypes.c_size_t), ("job", ctypes.c_size_t), ("peak", ctypes.c_size_t), ("peaks", ctypes.c_size_t)]

    k.CreateJobObjectW.restype = k.GetCurrentProcess.restype = w.HANDLE
    k.SetInformationJobObject.argtypes = [w.HANDLE, ctypes.c_int, ctypes.c_void_p, w.DWORD]
    k.AssignProcessToJobObject.argtypes = [w.HANDLE, w.HANDLE]
    k.SetProcessWorkingSetSizeEx.argtypes = [w.HANDLE, ctypes.c_size_t, ctypes.c_size_t, w.DWORD]
    job, me, limits = k.CreateJobObjectW(None, None), k.GetCurrentProcess(), Limits()
    limits.basic.flags, limits.process = 0x100, int(MOST * 2**30)
    held = k.SetInformationJobObject(job, 9, ctypes.byref(limits), ctypes.sizeof(limits)) and k.AssignProcessToJobObject(job, me)
    if not held or not k.SetProcessWorkingSetSizeEx(me, 50 << 20, int(REAL * 2**30), 4 | 2):
        sys.exit("couldn't be held to its memory, so it didn't start")


room = free()
short = room and (room[0] < 2 * REAL or room[1] < 2 * MOST)
print(f"Each picture needs up to {MOST} GB, {REAL:g} of it real memory, and won't start without twice that free" + (f": {room[1]:.0f} and {room[0]:.1f} GB are{', which is not enough. Close something first' if short else ''}" if room else ""), file=sys.stderr)
if short:
    sys.exit(3)
if "--need" in sys.argv:
    sys.exit(0)
if os.name == "nt":
    hold()

import cv2
import numpy as np
import onnxruntime as ort
from PIL import Image, ImageFilter

arg = dict(a.lstrip("-").split("=", 1) for a in sys.argv[1:] if "=" in a)
MODEL = arg.get("model") or os.path.expanduser("~/.rembg/models/birefnet-general/birefnet-general.onnx")

# How the page sets it (src/new/hub/channels/stage.tsx): the picture 1.2 of 640 px tall, what matters at 52% of a 390 px phone; the name from
# 88 px down, 16 px in on either side, "The" small above it; their head from three tenths of the way down its letters.
H, PHONE, SIDE, NAME, THE = 640 * 1.2, 390, 16, 88, 24
CROWD = 640  # a crowd's picture is set smaller, for more of them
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
    raw = matte(session, im)
    Image.fromarray((raw * 255).astype("uint8")).save(one["file"] + ".matte.png")
    a = np.clip((raw - 0.25) / 0.6, 0, 1)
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
        # Their heads are where the tops of those in the phone's part of it are, not the tall hat at the picture's far end.
        half = PHONE / CROWD * h / 2
        seen = solid[:, int(max(0, x - half)) : int(x + half)]
        top = int(np.where(seen.sum(axis=1) > seen.shape[1] * 0.06)[0][0])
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


one = json.load(sys.stdin)
how = ort.SessionOptions()
how.intra_op_num_threads = how.inter_op_num_threads = 1
how.enable_cpu_mem_arena = how.enable_mem_pattern = False
try:
    out = cut(ort.InferenceSession(MODEL, how, providers=["CPUExecutionProvider"]), one)
except Exception as e:
    out = {"none": f"{type(e).__name__}: {e}"[:200]}
print(json.dumps({"id": one["id"], **out}))
