// Dev-only: the field lab's story as one file (field-lab-shots.js makes it): the drive first, playing, with a button for each place; then the stills, a line or two each.
const shot = (pics, name, alt, title, words) => `<figure>${title ? `<h3>${title}</h3>` : ""}${words ? `<figcaption>${words}</figcaption>` : ""}<img src="${pics[name]}" alt="${alt}"></figure>`;

exports.story = ({ pics, css, js, art, upright, italic }) => `<!doctype html><html lang="en" class="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Where the down goes</title>
<style>
@font-face { font-family: "Archivo"; src: ${upright}; font-weight: 400 900; font-stretch: 62% 100%; }
@font-face { font-family: "Archivo"; src: ${italic}; font-weight: 800 900; font-stretch: 62% 125%; font-style: italic; }
:root { --font-archivo: "Archivo", "Arial Narrow", Arial, sans-serif; color-scheme: dark; }
${css}
html, body { margin: 0; background: #06080c; color: #f4f2f8; -webkit-text-size-adjust: 100%; }
::selection { background: rgba(255, 255, 255, .28); }
.st { font-family: var(--font-archivo); max-width: 430px; margin: 0 auto; }
.st h1, .st h2 { font-weight: 800; font-stretch: 62%; font-style: italic; text-transform: uppercase; line-height: 1; margin: 0; text-wrap: balance; }
.st h1 { font-size: 30px; padding: 14px 16px 4px; }
.st h2 { font-size: 34px; padding: 64px 16px 8px; }
.st p, .st figcaption, .st li { font-size: 17px; line-height: 1.4; color: #c3c9d6; margin: 0; text-wrap: pretty; }
.st p, .st ul { padding: 0 16px; }
.st h1 + p { font-size: 16px; padding-bottom: 10px; }
.st figure { margin: 30px 0 0; }
.st h3 { font-size: 20px; line-height: 1.2; font-weight: 800; margin: 0; padding: 0 16px 4px; }
.st figcaption { padding: 0 16px 12px; }
.st img { display: block; width: 100%; height: auto; }
.st .tight figure { margin-top: 14px; }
.st .tight h3 { font-size: 17px; padding-bottom: 0; }
.st ul { list-style: none; margin: 14px 0 0; display: grid; gap: 14px; }
.st li b { color: #f4f2f8; }
.st .end { padding-bottom: 72px; }
#root { --lab-h: clamp(520px, calc(100svh - 88px), 740px); border-block: 1px solid #262c3a; }
</style></head><body><main class="st">
<h1>What down is it?</h1>
<p>Ten real plays, over and over. Tap a place, look away, look back.</p>
<div class="nd" id="root"></div>

<h2>The same play, four ways</h2>
${shot(pics, "same-today", "Today", "Today", "The down is small, on its own line, away from the ball and away from the score.")}
${shot(pics, "same-flag", "The down on the flag", "On the flag", "The flag was already at the ball, in the team’s colour, pointing the way they’re going. Now it says the down, half as big again. The ball under a logo says who has it too.")}
${shot(pics, "same-clock", "The down by the clock", "By the clock", "Always in the same spot, as on TV. But it’s far from the ball, and it squeezes the clock.")}
${shot(pics, "same-grass-word", "The word on the grass first", "On the grass", "It has to share with INCOMPLETE. First the word, for two seconds.")}
${shot(pics, "same-grass", "Then the down on the grass", "", "Then the down. It’s the biggest, but the lines and the ball run through it.")}

<h2>Painted on the grass</h2>
<p>From the whistle to the next snap, under the ball, its line, the X and the numbers. The word above the field is gone. Who threw it to whom stays.</p>
<div class="tight">
${shot(pics, "word-sack", "SACK painted on the grass")}
${shot(pics, "word-drive-9", "FIRST DOWN painted on the grass")}
${shot(pics, "word-interception", "INTERCEPTION painted on the grass")}
${shot(pics, "word-fumble", "FUMBLE painted on the grass")}
${shot(pics, "word-nogood", "NO GOOD painted on the grass")}
${shot(pics, "word-drive-12", "FLAG painted on the grass")}
${shot(pics, "word-turnover", "TURNOVER painted on the grass")}
</div>
<figure><h3>When the game stops</h3><figcaption>A little brighter, as nothing’s moving over it.</figcaption></figure>
<div class="tight">
${shot(pics, "word-drive-11", "TIMEOUT painted on the grass")}
${shot(pics, "word-warning", "TWO MINUTE WARNING painted on the grass")}
${shot(pics, "word-halftime", "HALFTIME painted on the grass")}
</div>
<ul>
<li><b>Nothing painted:</b> a run or a catch short of a first down, a punt, a kickoff, a kneel. The yards beside the ball say it.</li>
<li><b>As they are today:</b> a touchdown, a field goal and a safety have their own.</li>
<li><b>A review:</b> ESPN doesn’t tell us while they’re looking. The grass keeps the call, and changes if the call does.</li>
</ul>

<h2>It always fits</h2>
<p>Made-up spots: the longest downs, and both ends of the field.</p>
<div class="tight">
${shot(pics, "fit-goal", "4th and goal")}
${shot(pics, "fit-long", "3rd and 27")}
${shot(pics, "fit-far", "1st and 10 near the far end")}
${shot(pics, "fit-own", "1st and 10 backed up to their own goal line, the flag in front of the ball")}
</div>
${shot(pics, "pairs", "Eight pairs of teams", "In hard pairs of colours", "Two blues, two reds, black, gold, orange, two greens.")}

<h2>Each logo on tonight’s colour</h2>
${shot(pics, "giants-today", "The Giants' logo on navy", "Today", "The Giants are navy at the top and red everywhere else.")}
${shot(pics, "giants-night", "The Giants' logo on red", "Drawn", "Red at the top, in the end zone and on their fans’ comments.")}

<h2>In your couch’s own watch along</h2>
<p>It’s the same field, so it gets all of this too. Its score has the ball under the logo already.</p>
${shot(pics, "couch-flag", "The couch's own watch along with the down on the flag")}

<h2>What I’d build</h2>
<p>The down on the flag, the words on the grass, and the logos on tonight’s colours.</p>
<ul class="end">
<li><b>1. The down on the flag: yes or no?</b><br>“At DET 34” goes. The yard numbers on the grass show it.</li>
<li><b>2. A second copy of your couch’s team logos: yes or no?</b><br>Each is saved as one picture with its colour in it, so the Giants on red needs its own. A logo somebody added themselves would get a border in tonight’s colour instead.</li>
</ul>
</main>
<script>window.__LOGOS = ${art};</script><script>${js}</script></body></html>`;
