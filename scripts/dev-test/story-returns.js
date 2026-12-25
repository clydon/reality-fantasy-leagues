// Dev-only: the story of somebody who leaves and comes back (docs/PLAN-returns.md), as one page to publish as a private Artifact. It takes
// returns-look.js's pictures (.ui-atlas/returns) and the same pages from the code before (.ui-atlas/returns-before, --root=), all made up.
//
//   node scripts/dev-test/returns-look.js && node scripts/dev-test/returns-look.js --shows=back --who=alex --root=<the code before> --out=.ui-atlas/returns-before
//   node scripts/dev-test/story-returns.js [--out=.ui-atlas/returns-story/came-back.html]
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const OUT = arg("out", ".ui-atlas/returns-story/came-back.html");
const NOW = ".ui-atlas/returns";
const WAS = ".ui-atlas/returns-before";

/** One picture, at a phone's size or a part of it (`cut`: top and height, in the page's own pixels). */
async function shot(dir, name, alt, cut) {
  let img = sharp(path.join(dir, `${name}.png`));
  const { width, height } = await img.metadata();
  const [top, tall] = cut ? [cut[0] * 2, Math.min(cut[1] * 2, height - cut[0] * 2)] : [0, Math.min(height, 1688)];
  img = img.extract({ left: 0, top, width, height: tall });
  const data = await img.webp({ quality: 84 }).toBuffer();
  return `<img src="data:image/webp;base64,${data.toString("base64")}" width="${width / 2}" height="${tall / 2}" alt="${alt}">`;
}
const frame = (img, tag, words) => `<figure>${tag ? `<span class="tag ${tag === "With this" ? "new" : "was"}">${tag}</span>` : ""}<button type="button" class="open" aria-label="See it full size">${img}</button><figcaption>${words}</figcaption></figure>`;
const pair = (a, b) => `<div class="row">${a}${b}</div>`;

(async () => {
  const s = {
    wallWas: await shot(WAS, "back-alex-cast", "The cast today: 4 still in, Cal in grey under Gone", [0, 700]),
    wall: await shot(NOW, "back-alex-cast", "The cast: 5 still in, Cal in colour with a green Back tag", [0, 700]),
    cardWas: await shot(WAS, "back-alex-face-1", "Cal's card today: evicted, Episode 3"),
    card: await shot(NOW, "back-alex-face-1", "Cal's card: out in Episode 3, back since Episode 6"),
    revealOut: await shot(NOW, "back-alex-reveal-04", "The reveal's next slide: Fay, evicted by house vote"),
    reveal: await shot(NOW, "back-alex-reveal-03", "A slide of the reveal: Cal Keep, back in the game, out since Episode 3, still on your team"),
    lastWas: await shot(WAS, "back-alex-lasttime-1", "Tonight today: Fay out", [115, 370]),
    last: await shot(NOW, "back-alex-lasttime-1", "Tonight: Cal back, Fay out", [115, 370]),
    epWas: await shot(WAS, "back-alex-episode-1", "Episode 6's page today, led by Fay"),
    ep: await shot(NOW, "back-alex-episode-1", "Episode 6's page, led by Cal, back in"),
    outlastWas: await shot(WAS, "back-alex-outlast-1", "Outlast today: 2nd, 2 points behind Riley, Cal went home"),
    outlast: await shot(NOW, "back-alex-outlast-1", "Outlast: 1st, 2 points ahead of Riley, Cal still in"),
    lineup: await shot(NOW, "back-alex-lineup-1", "Weekly Lineup: Cal on the bench with a Start button"),
    edgeWall: await shot(NOW, "edge-alex-cast", "The cast in three groups: Still in, The Edge, Gone", [0, 1000]),
    edgeCard: await shot(NOW, "edge-alex-facegone-1", "Hal's card: evicted, Episode 4, on the Edge"),
    rileyWall: await shot(NOW, "back-riley-cast", "Riley's cast: Cal in grey under Gone", [0, 740]),
    rileyCard: await shot(NOW, "back-riley-face-1", "Riley's card for Cal: evicted, Episode 3"),
  };
  const html = `<title>Somebody Came Back</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:ital,wdth,wght@0,75..100,400..900;1,75..100,800..900&display=swap">
<style>
/* Prime Time, the app's own look (dark only). One column of words; pictures in pairs, now on the left and with this on the right, side by side at any width. */
:root { --ground: #0b0e15; --plate: #1e2534; --card: #131824; --ink: #f3f6fb; --quiet: #9aa4b8; --edge: #2b3448; --back: #3fd69b; --on-back: #04130d; color-scheme: dark; --read: Archivo, "Helvetica Neue", Arial, sans-serif; }
* { box-sizing: border-box; }
body { background: var(--ground); color: var(--ink); font: 400 17px/1.55 var(--read); padding-block: 40px 72px; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); }
main { max-width: 820px; margin: 0 auto; display: grid; gap: 64px; }
section { display: grid; gap: 20px; }
h1, h2 { font-stretch: 75%; text-transform: uppercase; font-style: italic; font-weight: 900; line-height: .95; margin: 0; text-wrap: balance; }
h1 { font-size: clamp(44px, 11vw, 76px); }
h2 { font-size: clamp(30px, 6vw, 40px); }
p, ol { margin: 0; max-width: 62ch; }
.lead { font-size: 19px; }
.quiet { color: var(--quiet); }
.row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; align-items: start; }
figure { margin: 0; min-width: 0; display: grid; gap: 8px; }
.open { all: unset; display: block; cursor: zoom-in; }
.open:focus-visible { outline: 3px solid var(--back); outline-offset: 3px; border-radius: 6px; }
dialog { border: 0; padding: 0; margin: auto; background: transparent; width: min(420px, 100vw); max-width: 100vw; max-height: 100dvh; cursor: zoom-out; }
dialog::backdrop { background: rgba(4, 6, 10, .88); }
img { display: block; width: 100%; height: auto; border-radius: 6px; outline: 1px solid var(--edge); outline-offset: -1px; }
figcaption { font-size: 15px; line-height: 1.4; color: var(--quiet); }
.tag { justify-self: start; font-stretch: 75%; font-weight: 800; text-transform: uppercase; letter-spacing: .05em; font-size: 14px; padding: 4px 18px 4px 9px; clip-path: polygon(0 0, 100% 0, calc(100% - 9px) 100%, 0 100%); }
.was { background: var(--plate); color: var(--ink); }
.new { background: var(--back); color: var(--on-back); }
ol { display: grid; gap: 14px; padding: 0; list-style: none; counter-reset: n; }
ol li { counter-increment: n; background: var(--card); border-radius: 4px; padding: 14px 16px 14px 52px; position: relative; }
ol li::before { content: counter(n); position: absolute; left: 16px; top: 10px; font-stretch: 75%; font-style: italic; font-weight: 900; font-size: 26px; line-height: 1.2; }
ol b { display: block; }
@media (min-width: 720px) { .row { gap: 24px; } }
</style>
<main>
<section>
  <h1>Somebody came back</h1>
  <p class="lead">Until now, once somebody left a show they were out for good in every game, even if the show let them back in. This is what it looks like when they return.</p>
  <p class="quiet">Both shows here are made up, and so is everybody in them. In The Long House, viewers vote Cal back in on Episode 6, three episodes after the eviction. “Now” is the same season on the pages as they were without this. Tap any picture to see it full size.</p>
</section>

<section>
  <h2>The reveal tells it first</h2>
  <p>Cal's return is a slide of its own, before who went home. It says how long they were out, and whether they're still on your team.</p>
  ${pair(frame(s.reveal, "With this", "The new slide."), frame(s.revealOut, "Already there", "The slide after it."))}
</section>

<section>
  <h2>In colour again</h2>
  <p>Cal moves up to Still in and the count follows. The green Back tag is there for that one night.</p>
  ${pair(frame(s.wallWas, "Now", "Cal is in grey, four still in."), frame(s.wall, "With this", "Cal is back, five still in."))}
</section>

<section>
  <h2>Their card says both</h2>
  <p>When they left, when they came back, and nothing scored for the nights between.</p>
  ${pair(frame(s.cardWas, "Now", "Evicted, and that's the end of it."), frame(s.card, "With this", "Out in Episode 3, back since Episode 6."))}
</section>

<section>
  <h2>The night's own pages</h2>
  <p>Tonight's look back and the episode's page lead with it.</p>
  ${pair(frame(s.lastWas, "Now", "Tonight says only that Fay went."), frame(s.last, "With this", "Cal back, Fay out."))}
  ${pair(frame(s.epWas, "Now", "Episode 6, with no Cal in it."), frame(s.ep, "With this", "Cal first, then Fay."))}
</section>

<section>
  <h2>Your games count them</h2>
  <p>Alex drafted Cal and never replaced them, so Cal is still Alex's. In Outlast that's worth first place.</p>
  ${pair(frame(s.outlastWas, "Now", "Second, with Cal gone."), frame(s.outlast, "With this", "First, with Cal still in."))}
  ${pair(frame(s.lineup, "With this", "In Weekly Lineup, Cal is on the bench, ready to start."), "<div></div>")}
</section>

<section>
  <h2>A show with an Edge</h2>
  <p>In Castaway Key, whoever's voted out waits on the Edge for a way back. They're out in every game like anybody else. The cast shows who could still return, under the show's own name for the place, until they're back or out for good.</p>
  ${pair(frame(s.edgeWall, "With this", "Three on the Edge, two gone for good."), frame(s.edgeCard, "With this", "Hal's card says so too."))}
</section>

<section>
  <h2>Riley hasn't seen it yet</h2>
  <p>Riley is on Episode 5. Cal is still gone everywhere Riley looks: no tag, no count that's off by one, no pick offered again, no notification.</p>
  ${pair(frame(s.rileyWall, "With this", "Riley's cast."), frame(s.rileyCard, "With this", "Riley's card for Cal."))}
</section>

<section>
  <h2>Five calls that are yours</h2>
  <p>These are built the way I'd play them. Tell me any you'd change.</p>
  <ol>
    <li><b>A pool pick on somebody the night they left stays wrong.</b> You can pick them again from the episode after they return.</li>
    <li><b>Somebody you drafted is still yours if you never replaced them.</b> If you did, you keep the replacement and they're free for anybody to claim.</li>
    <li><b>Outlast goes by the last time they left.</b></li>
    <li><b>“Who goes home first” and “The order they go” use the first time they left.</b> “Who wins”, “Who makes the final” and “Who outlasts whom” use where they end up.</li>
    <li><b>Whoever left in between drops one place from that night on.</b> One more person finished ahead of them. Gus was 6th on the night they left, and is 7th once Cal is back. Episode 5's own page still says 6th.</li>
  </ol>
</section>
</main>
<dialog aria-label="Full size"></dialog>
<script>
const big = document.querySelector("dialog");
document.querySelectorAll(".open").forEach((b) => b.addEventListener("click", () => { big.replaceChildren(b.firstElementChild.cloneNode()); big.showModal(); }));
big.addEventListener("click", () => big.close());
</script>`;
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, html);
  console.log(OUT, `${(html.length / 1e6).toFixed(1)} MB`);
})();
