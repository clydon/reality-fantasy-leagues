// A place in a sport's table of points by place, by itself: the scoring sequence reads one (sequence/stats.js), and gameyourshow.com/play scores a line with
// that without the whole game spec in its page (src/play/room/along.ts).

/** A place or a range of them in a stat's points by place ("1", "4-10"), as { min, max }; null when it isn't one. */
function placeRange(key) {
  const m = /^(\d+)(?:-(\d+))?$/.exec(String(key));
  if (!m) return null;
  const min = Number(m[1]);
  const max = m[2] === undefined ? min : Number(m[2]);
  return min >= 1 && max >= min ? { min, max } : null;
}

module.exports = { placeRange };
