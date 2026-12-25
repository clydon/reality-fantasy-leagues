// A season's file held against itself (`library.js check`, and every maker): what no reader notices and no schema says. Pure: the file in, lines out, by
// episode and count and never by name, since whoever reads them may not have watched.
//
//   heldAgainstItself(file)   { wrong: [...], odd: [...] }
//
//   wrong   somebody never leaves and isn't there at the end of a finished season; somebody leaves twice, or does something after they've gone, on a show
//           with no way back; nobody won, where the show crowns somebody
//           or something everybody plays for every episode is won by nobody all season: a no nobody said
//   odd     a write-up that doesn't name somebody its episode's results say went: one of the two is mistaken, and a person says which
//
// It began with Survivor 48, where both wikis called one person by a name we didn't know, were read as "no", and outvoted the data that had them going:
// every answer could be read, nothing was missing, and somebody simply never left.
"use strict";

const plain = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

function heldAgainstItself(file) {
  const [wrong, odd] = [[], []];
  const cast = file.cast && file.cast.from === "chat" && Array.isArray(file.cast.answer?.castaways) ? file.cast.answer.castaways : null;
  const eps = (file.episodes || []).filter((e) => e.readers?.length).sort((a, b) => a.n - b.n);
  if (!cast || !eps.length) return { wrong, odd };
  const blocks = file.season.rules?.blocks ?? file.rules?.answer ?? null;
  // (What the show sprang later counts for the whole of it here: this asks only whether it hangs together.)
  const twists = [...(blocks?.twists ?? []), ...(file.season.rules?.later ?? []).flatMap((l) => l.blocks?.twists ?? [])];
  const means = new Map((blocks?.waysOut ?? []).map((w) => [plain(w.name), w.means]));
  const isWin = (method) => means.get(plain(method)) === "winner" || /\bwinner\b|^sole survivor$/i.test(String(method || ""));
  const comesBack = twists.some((t) => t.type === "comeback" && t.who === "peopleWhoLeft");
  const gone = new Map();
  let won = 0;
  for (const e of eps) {
    const people = e.readers[0].answer.castaways || [];
    let [twice, after] = [0, 0];
    for (const c of people) {
      if (gone.has(c.name) && !comesBack && Object.values(c).some((v) => v === "yes")) {
        if (c.leftTheGame === "yes") twice++;
        else after++;
      }
      if (c.leftTheGame !== "yes") continue;
      gone.set(c.name, e.n);
      if (isWin(c.exitMethod)) won++;
    }
    if (twice) wrong.push(`Episode ${e.n}: ${twice} who had left already leave again`);
    if (after) wrong.push(`Episode ${e.n}: ${after} who had left already do something`);
    const told = ` ${plain(`${e.recap?.headline || ""} ${e.recap?.summary || ""}`)} `;
    // (A dozen can go in one night of a dating show, and no write-up names them all.)
    if (!e.recap || e === eps[eps.length - 1] || people.filter((c) => c.leftTheGame === "yes").length > 3) continue;
    const went = people.filter((c) => c.leftTheGame === "yes").map((c) => cast.find((x) => x.name === c.name) || { name: c.name });
    const missed = went.filter((c) => ![c.goesBy, ...String(c.name).split(/[\s&]+/)].map(plain).some((w) => w && (told.includes(` ${w} `) || (w.length > 4 && told.replace(/ /g, "").includes(w.replace(/ /g, "")))))).length;
    if (missed) odd.push(`Episode ${e.n}: its write-up doesn't name ${missed} of the ${went.length} its results say went`);
  }
  // Every episode has a daily, and in most of them the file says each person there didn't win it: whoever wrote it down marked only the few who came
  // out of it with something (The Challenge's Tribunal), and the rest were read as a no.
  for (const seg of (blocks?.segments ?? []).filter((x) => x.often === "everyEpisode" && x.decidedBy === "result")) {
    const said = eps.map((e) => (e.readers[0].answer.castaways || []).flatMap((c) => Object.entries(c).filter(([k]) => k.startsWith(seg.id) && /Won$/.test(k)).map(([, v]) => v))).filter((vs) => vs.length && vs.every((v) => v === "yes" || v === "no"));
    const none = said.filter((vs) => !vs.includes("yes")).length;
    // (A show on three nights a week has it in one of them.)
    if (said.length > 3 && none * 2 > said.length) (none === said.length ? wrong : odd).push(`${seg.name}: nobody won it in ${none} of ${said.length} episodes`);
  }
  // Only a season that's over has an end to hold it to: everything listed has aired, and it's all in.
  const listed = file.season.episodes.filter((x) => x.number && (!x.type || x.type === "regular"));
  const over = listed.length > 0 && listed.every((x) => x.airdate && x.airdate <= file.made) && eps[eps.length - 1].n === Math.max(...listed.map((x) => x.number));
  if (over && (means.size === 0 || [...means.values()].includes("winner"))) {
    const never = cast.filter((c) => !gone.has(c.name)).length;
    if (never) wrong.push(`${never} of its ${cast.length} people never leave and aren't there at the end`);
    if (!won) wrong.push("Nobody wins it");
  }
  return { wrong, odd };
}

module.exports = { heldAgainstItself };
