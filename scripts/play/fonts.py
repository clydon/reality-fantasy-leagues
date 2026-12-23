# The page's two fonts (gameyourshow.com/play: docs/PLAN-guests.md, slice 1): Archivo as Google serves it to the app (next/font), cut to the
# letters and the weights and widths the page draws, so its first paint isn't waiting on 190 KB. Run once; what it writes is committed.
#   python scripts/play/fonts.py <archivo upright latin.woff2> <archivo italic latin.woff2>      (needs fonttools and brotli)
import sys
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

MARKS = "‘’“”–—−…·×→▶◀•"
READ = "".join(map(chr, range(0x20, 0x7F))) + "".join(map(chr, range(0xC0, 0x100))) + MARKS
CAPS = "".join(map(chr, range(0x20, 0x7F))) + "ÉÈÁÀÍÓÖÚÜÑÇéèáàíóöúüñç" + MARKS
for src, out, text, axes in [
    (sys.argv[1], "src/play/fonts/archivo.woff2", READ, {"wght": (400, 900), "wdth": (62, 100)}),
    (sys.argv[2], "src/play/fonts/archivo-italic.woff2", CAPS, {"wght": (800, 900), "wdth": (62, 125)}),
]:
    f = instantiateVariableFont(TTFont(src), axes)
    o = Options()
    o.flavor = "woff2"
    o.layout_features = ["kern", "liga", "tnum", "lnum", "mark", "ccmp", "locl"]
    s = Subsetter(o)
    s.populate(text=text)
    s.subset(f)
    f.flavor = "woff2"
    f.save(out)
    print(out)
