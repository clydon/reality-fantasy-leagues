// Dev-only: the story of "what do I do, when is it due, where do I go" for the user's phone (docs/PLAN-games-due.md part 3), from the frames
// forgetful-walk.js, forgetful-extra.js and forgetful-lock.js left in .ui-atlas/josie: one evening of Josie's, today beside after, the other moments, the
// same tab with ten games, and the before and after of every moment by every way in as one table. Needs those frames; nothing running.
//   node scripts/dev-test/forgetful-story.js        -> .ui-atlas/josie/story/whats-due.html, its pictures in img/ and files.json for the publish
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const sharp = require("sharp");
const ROOT = path.join(".ui-atlas", "josie");
const SMALL = path.join(ROOT, "small");

/** A frame made light for a phone, whole (or its first `h` css pixels). */
const jobs = [];
const pic = (src, h = null) => {
  const name = `${src.replace(/[\\/]/g, "_").replace(/\.png$/, "")}${h ? `-${h}` : ""}.webp`;
  jobs.push(async () => {
    const im = sharp(path.join(ROOT, src));
    const m = await im.metadata();
    const cut = h ? im.extract({ left: 0, top: 0, width: m.width, height: Math.min(m.height, h * 2) }) : im;
    await cut.webp({ quality: 82 }).toFile(path.join(SMALL, name));
  });
  return `small/${name}`;
};
const pair = (before, after, lens, caption, h) => ({ before: pic(`${before}.png`, h), after: pic(`${after}.png`, h), lens, caption: `<p>${caption}</p>` });
const frame = (src, lens, caption, h) => ({ src: pic(`${src}.png`, h), lens, caption: `<p>${caption}</p>` });

// Whether the first screen tells her the truth about what, when and where, with one tap to it (or, with nothing to do, says that).
const WAYS = ["A notification", "Home", "Tonight", "Games", "A game’s page"];
const TABLE = [
  ["One thing due tonight", "nnnyy", "yyyyy"],
  ["Two things due, two games", "nnnyn", "yyyyy"],
  ["Due, and an episode behind", "nyyny", "yyyyy"],
  ["Nothing till the results", "ynnny", "yyyyy"],
  ["She missed it", "ynnnn", "yyyyy"],
  ["She’s just saved", "nnnyn", "yyyyy"],
  ["Nothing due, a swap open", "nynny", "yyyyy"],
];
const mark = (c) => (c === "y" ? '<i class="m y" role="img" aria-label="yes"></i>' : '<i class="m n" role="img" aria-label="no"></i>');
const count = (k) => TABLE.reduce((n, r) => n + [...r[k]].filter((c) => c === "y").length, 0);
const table = `<div class="wt" role="table" aria-label="Before and after, by moment and by way in">
<div class="wr wh" role="row"><span></span>${WAYS.map((w) => `<span role="columnheader">${w}</span>`).join("")}</div>
${TABLE.map(([name, b, a]) => `<div class="wr" role="row"><b role="rowheader">${name}</b>${[...b].map((c, i) => `<span class="c" role="cell">${mark(c)}<em aria-hidden="true">›</em>${mark(a[i])}</span>`).join("")}</div>`).join("")}
</div>
<style>.wt{display:grid;gap:0;margin-top:16px;border:1px solid var(--line);border-radius:8px;background:var(--surface);overflow:hidden;max-width:760px}.wr{display:grid;grid-template-columns:minmax(0,1.5fr) repeat(5,minmax(0,1fr));align-items:center;gap:4px;padding:10px 8px 10px 12px;border-top:1px solid var(--line)}.wr:first-child{border-top:0}.wr b{font-size:13px;line-height:1.25;font-weight:600;text-wrap:balance}.wh span{font-size:11px;line-height:1.2;color:var(--muted);text-align:center}.c{display:flex;justify-content:center;align-items:center;gap:3px}.c em{font-style:normal;color:var(--muted);font-size:12px}.m{display:block;width:14px;height:14px;border-radius:50%}.m.y{background:var(--after)}.m.n{border:2px solid var(--warn)}</style>`;

(async () => {
  fs.rmSync(path.join(ROOT, "story"), { recursive: true, force: true });
  fs.mkdirSync(SMALL, { recursive: true });
  const tall = async (f) => Math.round((await sharp(path.join(ROOT, f)).metadata()).height / 2 / 844 * 10) / 10;
  const [was, is] = [await tall("before-10/two-games-full.png"), await tall("after-10/two-games-full.png")];
  const spec = {
    title: "Josie’s Wednesday",
    name: "whats-due",
    root: ROOT,
    intro: `<style>.lens{color:var(--fg);font-weight:700;font-size:15px;margin:0}figcaption{font-size:15px}.pair{margin-top:30px}.pair .frame:nth-child(2) figcaption{width:calc(200% + 14px);margin-left:calc(-100% - 14px)}@media (max-width:520px){.pair .frame:nth-child(2) figcaption{width:calc(200% + 10px);margin-left:calc(-100% - 10px)}figcaption{font-size:15px}}#ten .pair + .pair .frame:nth-child(2) figcaption{width:auto;margin-left:0}</style><h1>Josie’s Wednesday</h1><p class="lede">“I don’t know what to do, what’s due, or where to go.” It’s ten past seven, Survivor is on at eight, and two of her games are waiting. How it was is on the left, how it is on the right. Tap a picture to see it full size.</p><p class="lede"><b>You said yes to all of this, and it’s live.</b> Three things came after, and they’re first. The rest is as you saw it.</p><p class="lede">These are the real app, with made-up people. On the phone she’s called Jo.</p>`,
    sections: [
      {
        id: "since",
        title: "Since you said yes",
        lede: "<p>Three gaps the story left open. These aren’t live: they go up when you’ve said yes.</p>",
        pairs: [
          pair("since-before/own-saved", "since-after/own-saved", "She picks on a game’s own page", "Today her pick is saved and that’s the end of it. Her lineup in the other game is still waiting, and nothing here says so. Now it comes up by itself, as it already does from everywhere else. “Take it back” undoes the pick and puts this away."),
          pair("since-before/own-missed", "since-after/own-missed", "She forgot, and opens the game", "Today it says two things at once: change it until you start watching, and picks are closed. Now it says what happened and when the next one opens."),
          pair("since-before/home-missed", "since-after/home-missed", "She forgot, and opens Home", "Today Home says nothing. Now one quiet line says which game. Nothing yellow and nothing to tap, and it goes once the next pick opens."),
          pair("since-before/likes", "since-after/likes", "“If you like” takes trivia and calls", "It’s still one line, however many there are. Trivia and calls only join it for somebody who has done one on this show, or whose couch has done this one."),
        ],
        frames: [frame("since-after/likes-list", "She taps the line", "Each one can be put away on its own, and it comes back with the next one. Put away three times in a row, it stops coming up by itself.")],
      },
      {
        id: "evening",
        title: "One evening",
        lede: "<p>She has a lineup with an empty place, and a pick to make.</p>",
        pairs: [
          pair("lock-before", "lock-after", "7:10 PM, her phone buzzes", "It now says how many things, and by when. The words are the ones she’ll see when it opens."),
          pair("before/flow-two-push-step0", "after/flow-two-push-step0", "She taps it", "One thing at a time. “1 of 2” says there’s another, and what it is."),
          pair("before/flow-two-push-step1", "after/flow-two-push-step1", "She fills the place and saves", "Today it says “Something’s still open”, closes, and asks about notifications. She has to find the pick herself. Now the pick simply comes up."),
          pair("before/flow-two-push-step3", "after/flow-one-games-step1", "The pick", "Faces and names. The line about votes and the nine zeros moved to Stats, for whoever wants them. Anyone she’s used is at the end."),
          pair("before/flow-two-push-saved2", "after/flow-two-push-step2", "She saves the last one", "“All set for Ep 6.” Only now does it offer to remind her next week. It asks once, ever."),
        ],
      },
      {
        id: "doors",
        title: "The other ways in",
        lede: "<p>The same evening, if she opens the app herself. Whichever way she comes in, the first yellow thing is the first thing to do.</p>",
        pairs: [
          pair("before/two-home", "after/two-home", "Home", "The time is on the thing to do. The second one is right under it, by name. Today it’s “Also Pool Party”, below a game that needs nothing."),
          pair("before/two-games", "after/two-games", "The show’s Games tab", "What’s due is at the top with one big button. The first game under it is the one it’s about."),
          pair("before/two-tonight", "after/two-tonight", "The show’s Tonight", "Before eight, Watch Episode 6 can’t open yet, so it waits under what she can do now. Once the show starts, Watch goes back on top, as today."),
        ],
      },
      {
        id: "moments",
        title: "The other days",
        pairs: [
          pair("before/behind-games", "after/behind-games", "She’s an episode behind", "Today it ticks “All set”. Now the yellow is the episode to watch, and under it what comes after."),
          pair("before/thursday-home", "after/thursday-home", "Nothing to do yet", "Today it says “All set for Ep 7” when she hasn’t picked anyone. A tick now only means she did it."),
          pair("before/missed-tonight", "after/missed-tonight", "She missed it", "Today it says “All set”. Now it says what happened, in which game, and when the next one opens."),
          pair("before/owed-games", "after/owed-games", "Somebody of hers went home", "Replacing Ana is due, so it’s yellow. Swapping somebody in the other game is only if she likes."),
          pair("before/swaps-games", "after/swaps-games", "Nothing due, but she could swap", "Your idea: optional things in one small line, with an × to put it away. Never yellow, never counted, never a notification."),
        ],
        frames: [
          frame("extra/away-2", "She tapped the ×", "Gone from every page until the next chance to swap, and Undo brings it back. It’s still on the game’s own card. Put away three times in a row, it stops coming up by itself until she uses one."),
        ],
      },
      {
        id: "ten",
        title: "Somebody with ten games",
        lede: `<p>From four games on, a line each. The whole tab is ${is} screens long. Today it’s ${was}.</p>`,
        pairs: [
          pair("before-10/two-games", "after-10/two-games", "Ten games, nine things due", "Name, place, how far from first, and what the last episode gave, in columns to read down. A dot means something’s due."),
          pair("before-10/two-games-full", "after-10/two-games-full", "The whole tab, top to bottom", "Nothing is gone. A tap opens a game right there, with everything its card has today."),
        ],
        frames: [frame("extra/line-open", "One opened", "Its move first, then everyone’s picks, the last episode, and the way to its page.")],
      },
      {
        id: "table",
        title: "Before and after",
        lede: `<p>Seven moments, five ways in. A full dot: the first screen tells her what, when and where, or truly says there’s nothing. Before all this, ${count(1)} of 35 did. With the three things above, all ${count(2)} do.</p>`,
        after: `${table}<p>For two things due, she’s done in 5 taps from anywhere. Today it’s 6 from a notification, Home or Tonight, and she has to find the second one herself.</p>
<div class="callout"><h3>What’s left</h3><ul class="tight"><li>For now, bonus bets left over aren’t in “If you like”.</li><li>Sports had the same trouble, and those fixes go up without waiting, since nothing looks different. A full NBA lineup was called short, a season-long Pick’em was never reminded, and next week’s lineup wasn’t mentioned until somebody opened the game.</li></ul></div>
<div class="callout"><h3>Three things to say yes or no to</h3><ul class="tight"><li>A pick saved on a game’s own page brings up your next one.</li><li>Home says once that a pick never went in.</li><li>Trivia and calls join “If you like”, in the same one line.</li></ul></div>`,
      },
    ],
  };
  await Promise.all(jobs.map((j) => j()));
  const file = path.join(ROOT, "story-spec.json");
  fs.writeFileSync(file, JSON.stringify(spec, null, 1));
  process.stdout.write(execFileSync(process.execPath, [path.join("scripts", "dev-test", "story-page.js"), file]).toString());
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
