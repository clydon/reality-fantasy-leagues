// A phone of whoever runs the site: the app marks it as they're signed in on it, and gameyourshow.com/play, which is on the same address and knows nobody, says so as it goes into a room, so nobody's phone
// buzzes about its owner (rooms/src/worker.ts `tellCame`). It's no secret and opens nothing: somebody who marks theirs isn't told of, and that's all.
const KEY = "gys.ours";

export function markOurPhone() {
  try {
    if (localStorage.getItem(KEY) !== "1") localStorage.setItem(KEY, "1");
  } catch {
    // A private window: they're told of like anybody.
  }
}
export function isOurPhone(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}
