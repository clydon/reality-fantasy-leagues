// What a link shows in a text (docs/PLAN-guests.md, "The link's picture"; docs/VISUAL-ASSETS.md), drawn here from the app's own type, faces and chips, and looked at about three inches wide: one thing
// to read, very large, all of it inside the middle square, which is what some of them keep.
//
//   node scripts/play/link-cards.js                    both: rooms/src/cards.bin and .json (a room's), src/play/link.jpg (/play's own)
//   node scripts/play/link-cards.js --look=<dir>       writes neither: a few games' and /play's, as pictures, and each in a text at a phone's width
//
// A room's says which game it is: two teams, a band each in its own colour, and what there is to do. There are 992 of them and none is kept. A PNG is rows of points packed top to bottom, so each
// team's two bands (over, and under), in each size its name may be, and the foot are packed here by themselves, to be set one after another by the rooms' Worker (rooms/src/card.ts): no drawing and no packing there, only
// copying. That's why nothing crosses from one band to the next. (Never a league's logo: strangers see it.)
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const { launch } = require("../dev-test/browser");

const ROOT = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src") }, jsx: true });
const React = require("react");
// (jiti writes the app's own tags out as calls on it.)
globalThis.React = React;
const { renderToStaticMarkup } = require("react-dom/server");
const { faceUri } = jiti("../../src/new/ui/face-art.ts");
const { Disc } = jiti("../../src/new/sports/midgame/table.tsx");
const { teamField } = jiti("../../src/new/sports/team-field.ts");
const { stepped, teamLook } = jiti("../../src/lib/team-look/colours.ts");
const { lettersSvg, wideOf } = jiti("../../src/lib/team-look/draw.ts");
const TEAMS = require("./teams.json");

const W = 1200;
/** The two bands and the foot. */
const [BAND, FOOT] = [238, 154];
const H = BAND * 2 + FOOT;
/** The middle square, less a little: whatever has to be read is in it. */
const MID = 600;
const LINE = "Call what happens next";
/** What a link to /play is called (scripts/play/build.js). */
const PLAYS = "Call what happens next in the football game";
const font = (f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(ROOT, "src/play/fonts", f)).toString("base64")}) format("woff2")`;
/** Whoever's on each side: made-up people, on the app's own chips. */
const FACES = [[["man.cap.shades.smirk", "#f2804b", 2], ["toast.egg.happy.grin", "#8db85e", 1]], [["woman.afro.glasses.smile", "#a76bb0", 0], ["frog.party.open.tongue", "#4ea88c", 1]]];
const CSS = `
@font-face { font-family: A; src: ${font("archivo.woff2")}; font-weight: 400 900; font-stretch: 62% 100%; font-style: normal; }
@font-face { font-family: A; src: ${font("archivo-italic.woff2")}; font-weight: 800 900; font-stretch: 62% 125%; font-style: italic; }
:root { --font-display: A; --chart-1: #e86a4a; --chart-3: #f0b429; --chart-4: #4f9ddb; --chyron: #f5c542; --chyron-foreground: #14161d; --foreground: #f3f6fb; }
* { margin: 0; box-sizing: border-box; }
body { width: ${W}px; height: ${H}px; overflow: hidden; background: #06080c; color: #f3f6fb; font-family: A; }
.block { display: block } .relative { position: relative } .absolute { position: absolute } .inset-0 { inset: 0 } .overflow-visible { overflow: visible } .overflow-hidden { overflow: hidden } .rounded-full { border-radius: 999px }
.title { font-stretch: 62%; font-weight: 900; font-style: italic; text-transform: uppercase; letter-spacing: .01em; word-spacing: .14em; white-space: nowrap; line-height: 1; will-change: transform; }
.band { position: absolute; left: 0; right: 0; height: ${BAND}px; overflow: hidden; display: grid; place-items: center; }
.mark { position: absolute; left: 44px; width: 206px; display: grid; place-items: center; }
.foot { position: absolute; left: 0; right: 0; top: ${BAND * 2}px; height: ${FOOT}px; background: #0b0e15; display: grid; place-items: center; }
`;
const disc = (size, kind, [face, colour]) => renderToStaticMarkup(React.createElement(Disc, { size, kind, face: React.createElement("img", { src: faceUri(face, colour, 240), width: "100%", height: "100%", style: { display: "block" } }) }));
/** The sizes a team's name comes in: both of a game's are the same one, the largest the longer has room for, or one of them looks to be whose game it is. */
const SIZES = [107, 148, 190];
/** Their left edge, the line's under them with it: a scoreboard's. */
const LEFT = (W - MID) / 2;
/** A team's letters as the app draws them (src/lib/team-look), straight on its band. */
const lettersOf = (abbr, color) => ((t) => lettersSvg(t, Math.min(92, 196 / wideOf(abbr)), stepped(t.main, "lit")))(teamLook({ abbr, color }));
const band = (name, i, size) => {
  const [abbr, colour] = TEAMS[name];
  // Its colour only goes across, never down, and in plain strips: a row that's the one over it again packs to nothing, and there are a hundred and forty of these in the Worker. (A gradient as a browser draws
  // one is speckled, so that it's smooth, and no row's like another: they came to eleven megabytes.)
  const [lit, rest] = [teamField(colour, "lit", !i), teamField(colour, "rest", !i)];
  const ground = Array.from({ length: W / 6 }, (_, k) => `<i style="position:absolute;top:0;bottom:0;left:${k * 6}px;width:6px;background:color-mix(in oklab, ${lit}, ${rest} ${Math.max(0, ((i ? W / 6 - 1 - k : k) / (W / 6) - 0.24) * 66).toFixed(1)}%)"></i>`).join("");
  return `<div class="band" style="top:${i * BAND}px">${ground}<span class="mark">${lettersOf(abbr, colour)}</span>${FACES[i].map(([f, c, kind], k) => `<span style="position:absolute;top:${[50, 62][k]}px;left:${[930, 1036][k]}px">${disc(126, kind, [f, c])}</span>`).join("")}<b class="title" data-name="${name}" style="position:absolute;left:${LEFT}px;top:${BAND / 2}px;transform:translateY(-50%);font-size:${size}px">${name}</b></div>`;
};
const foot = () => `<div class="foot"><b class="title fit" data-most="${MID}" style="font-size:82px">${LINE}</b></div>`;
const game = (a, b, size) => `<style>${CSS}</style>${band(a, 0, size)}${band(b, 1, size)}${foot()}`;

/** /play's own: a question's card as it is on every phone (src/new/sports/midgame/table.tsx), with everybody's chips on it. The same ground, slant, type and chips, and only what can be read. */
const YES = [["frog.party.open.tongue", "#4ea88c", 1], ["man.cap.shades.smirk", "#f2804b", 2], ["woman.afro.glasses.smile", "#a76bb0", 1], ["toast.egg.happy.grin", "#8db85e", 2]];
const NO = [["cat.none.wink.smile", "#5089c9", 1], ["bear.cowboy.calm.flat", "#e8b33f", 0], ["man.curls.stars.grin", "#e86f9a", 2]];
const play = () => {
  const chips = (all, from, step) => all.map(([f, c, kind], i) => `<span style="position:absolute;left:${from + i * step}px;bottom:${i % 2 ? 22 : 34}px"><i style="position:absolute;inset:66% 0 -12% 0;border-radius:50%;background:rgba(0,0,0,.45)"></i>${disc(158, kind, [f, c])}</span>`).join("");
  const side = (i, name, inside) => `<div style="position:absolute;top:286px;bottom:0;${i ? "left:583px;right:0;clip-path:polygon(34px 0,100% 0,100% 100%,0 100%)" : "left:0;right:583px;clip-path:polygon(0 0,100% 0,calc(100% - 34px) 100%,0 100%)"};background:${i ? "#141822" : "#2a3240"}">${i ? "" : '<i style="position:absolute;left:0;right:0;top:0;height:8px;background:#f3f6fb"></i>'}<b class="title" style="position:absolute;top:20px;${i ? "left:112px" : "right:112px"};font-size:138px">${name}</b>${inside}</div>`;
  return `<style>${CSS}</style><div style="position:absolute;inset:0;background:#06080c"></div><div style="position:absolute;left:0;right:0;top:0;height:286px;background:#1e2534;display:grid;place-items:center;align-content:center"><b class="title fit" data-most="${MID}" style="font-size:190px;line-height:.86">Touchdown</b><b class="title fit" data-most="${MID}" style="font-size:138px;line-height:.9">this drive?</b></div>${side(0, "Yes", chips(YES, 26, 134))}${side(1, "No", chips(NO, 70, 176))}`;
};
/** How each comes in a text: a phone's own dark, what's sent on the right, the picture, its title and the site, as Messages has them. `cols`: threads side by side, each [its heading, [what it's a link to, picture or none, title]]. */
const thread = (cols) => `<style>${CSS} body { width: ${cols.length * 412}px; height: auto; background: #101411; font-family: Roboto, "Segoe UI", sans-serif; overflow: visible; display: flex } .t { width: 412px; padding: 16px 12px 22px 76px; border-left: 1px solid #2a302b } .t:first-child { border: 0 } h1 { font-size: 21px; color: #fff; margin: 0 0 14px -60px } h2 { font-size: 13px; font-weight: 500; color: #9aa59d; margin: 0 4px 6px; text-align: right } .m { border-radius: 22px 22px 4px 22px; overflow: hidden; background: #0c241b; margin-bottom: 20px } .m img { display: block; width: 100% } .m p { padding: 12px 16px 6px; font-size: 17px; line-height: 1.35; color: #c9f5da } .m small { display: block; padding: 0 16px 14px; font-size: 13px; color: #a9cdb8 }</style>${cols.map(([name, all]) => `<section class="t"><h1>${name}</h1>${all.map(([what, png, title]) => `<h2>${what}</h2><div class="m">${png ? `<img src="data:image/${png[0] === 0xff ? "jpeg" : "png"};base64,${png.toString("base64")}">` : ""}<p>${title}</p><small>www.gameyourshow.com</small></div>`).join("")}</section>`).join("")}`;

async function browser() {
  const b = await launch();
  const p = await b.newPage({ viewport: { width: W, height: H } });
  /** Drawn, each of its lines as large as its place. */
  const draw = async (html, o = {}) => {
    await p.setContent(html);
    await p.evaluate(async () => {
      await Promise.all(["italic 900 100px A", "800 100px A"].map((x) => document.fonts.load(x)));
      await document.fonts.ready;
      await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
      for (const e of document.querySelectorAll(".fit")) {
        const [w, most] = [e.getBoundingClientRect().width, Number(e.dataset.most)];
        if (w > most) e.style.fontSize = `${(parseFloat(getComputedStyle(e).fontSize) * most) / w}px`;
      }
    });
    return p.screenshot(o);
  };
  /** How many of the sizes each team's name has room for. */
  const room = async () => {
    await p.setContent(`<style>${CSS}</style>${Object.keys(TEAMS).map((n) => `<b class="title" data-n="${n}" style="position:absolute;font-size:100px">${n}</b>`).join("")}`);
    const wide = await p.evaluate(async () => (await document.fonts.load("italic 900 100px A"), await document.fonts.ready, Object.fromEntries([...document.querySelectorAll("[data-n]")].map((e) => [e.dataset.n, e.getBoundingClientRect().width / 100]))));
    return Object.fromEntries(Object.entries(wide).map(([n, w]) => [n, SIZES.filter((s) => s * w <= MID).length]));
  };
  return { p, draw, room, close: () => b.close() };
}

// ---- the pieces ----

const CRC = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0);
  return n >>> 0;
});
const crc = (b) => {
  let c = ~0;
  for (const n of b) c = (c >>> 8) ^ CRC[(c ^ n) & 255];
  return ~c >>> 0;
};
const chunk = (type, data) => {
  const b = Buffer.alloc(data.length + 12);
  b.writeUInt32BE(data.length, 0);
  b.write(type, 4, "latin1");
  data.copy(b, 8);
  b.writeUInt32BE(crc(b.subarray(4, data.length + 8)), data.length + 8);
  return b;
};
const adler = (b) => {
  let [x, y] = [1, 0];
  for (const n of b) (x = (x + n) % 65521), (y = (y + x) % 65521);
  return ((y << 16) | x) >>> 0;
};
/** A picture's points by number, in no more colours than it's given (a PNG has 256 in all: 120 for each team's band and what's left for the foot), numbered from `from`; and those colours. */
async function few(sharp, img, most, from) {
  for (let quality = 98; quality > 20; quality -= 3) {
    const px = await sharp(await img.clone().png({ palette: true, dither: 0, quality }).toBuffer()).removeAlpha().raw().toBuffer();
    const of = new Map();
    const at = Buffer.alloc(px.length / 3);
    for (let k = 0; k < at.length; k++) {
      const c = px.readUIntBE(k * 3, 3);
      if (!of.has(c)) of.set(c, of.size);
      at[k] = Math.min(255, from + of.get(c));
    }
    if (of.size > most) continue;
    const colours = Buffer.alloc(most * 3);
    for (const [c, k] of of) colours.writeUIntBE(c, k * 3, 3);
    return { at, colours };
  }
  throw new Error(`it won't go in ${most} colours`);
}
async function pieces(b) {
  const sharp = require("sharp");
  const all = [];
  let at = 0;
  const put = (buf, more = []) => (all.push(buf), (at += buf.length), [at - buf.length, buf.length, ...more]);
  const cut = async (png, top, h, most, from) => {
    const x = await few(sharp, sharp(png).extract({ left: 0, top, width: W, height: h }).removeAlpha(), most, from);
    // Each row as it is (a nought before it says so): what's in it is numbers, and the one beside it or over it says nothing of what it'll be.
    const rows = Buffer.concat(Array.from({ length: h }, (_, y) => Buffer.concat([Buffer.from([0]), x.at.subarray(y * W, (y + 1) * W)])));
    const packed = zlib.deflateRawSync(rows, { level: 9, memLevel: 9, finishFlush: zlib.constants.Z_FULL_FLUSH });
    const [colours] = put(x.colours);
    return put(chunk("IDAT", top ? packed : Buffer.concat([Buffer.from([0x78, 0xda]), packed])), [rows.length, adler(rows), colours, x.colours.length]);
  };
  const size = Buffer.alloc(13);
  size.writeUInt32BE(W, 0), size.writeUInt32BE(H, 4), size.set([8, 3, 0, 0, 0], 8);
  const head = put(Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", size)]));
  const teams = {};
  let foot = null;
  for (const [name, n] of Object.entries(await b.room())) {
    if (!n) throw new Error(`${name} hasn't room at the least there is`);
    teams[name] = [[], []];
    for (const size of SIZES.slice(0, n)) {
      const png = await b.draw(game(name, name, size));
      teams[name][0].push(await cut(png, 0, BAND, 120, 0));
      teams[name][1].push(await cut(png, BAND, BAND, 120, 120));
      foot ??= await cut(png, BAND * 2, FOOT, 16, 240);
    }
  }
  const tail = put(chunk("IEND", Buffer.alloc(0)));
  const bin = Buffer.concat(all);
  const v = require("crypto").createHash("sha256").update(bin).digest("hex").slice(0, 8);
  fs.writeFileSync(path.join(ROOT, "rooms/src/cards.bin"), bin);
  fs.writeFileSync(path.join(ROOT, "rooms/src/cards.json"), `${JSON.stringify({ v, head, tail, foot, teams }).replace(/"(?=[A-Z0-9][A-Za-z0-9]+":\[\[)/g, '\n"')}\n`);
  console.log(`rooms/src/cards.bin: ${(bin.length / 1024).toFixed(0)} KB, Bills at Patriots ${((teams.Bills[0][1][1] + teams.Patriots[1][1][1] + foot[1]) / 1024).toFixed(0)}`);
}

if (require.main === module) (async () => {
  const look = (process.argv.find((a) => a.startsWith("--look=")) || "").slice(7);
  const b = await browser();
  if (look) {
    fs.mkdirSync(look, { recursive: true });
    const room = await b.room();
    const sized = (x, y) => game(x, y, SIZES[Math.min(room[x], room[y]) - 1]);
    for (const [x, y] of [["Bills", "Patriots"], ["Buccaneers", "Commanders"], ["Steelers", "Saints"], ["Jets", "49ers"]]) fs.writeFileSync(path.join(look, `${x}-${y}.png`), await b.draw(sized(x, y)));
    const [own, one] = [await b.draw(play()), await b.draw(sized("Bills", "Patriots"))];
    fs.writeFileSync(path.join(look, "play.png"), own);
    // `--was=<file>`: the picture there was, to hold them beside. (A room's letters had none, nor a word of their own.)
    const was = (process.argv.find((a) => a.startsWith("--was=")) || "").slice(6);
    const now = ["New", [["A public lobby’s letters", one, "Bills at Patriots: call what happens next"], ["A friends’ room’s letters", one, "Watch Bills at Patriots with me"], ["gameyourshow.com/play", own, PLAYS]]];
    const then = was && ["Today", [["A public lobby", fs.readFileSync(was), PLAYS], ["A friends’ room’s letters", null, "Play · Game Your Show"], ["gameyourshow.com/play", fs.readFileSync(was), PLAYS]]];
    await b.p.setViewportSize({ width: was ? 824 : 412, height: 400 });
    fs.writeFileSync(path.join(look, "in-a-text.png"), await b.draw(thread(was ? [then, now] : [now]), { fullPage: true }));
    // The middle square, no larger than a thumb: what some of them keep.
    await b.p.setViewportSize({ width: 412, height: 100 });
    fs.writeFileSync(path.join(look, "square.png"), await b.draw(`<style>body{margin:0;width:412px;height:100px;display:flex;gap:12px;padding:10px;background:#101411}i{width:80px;height:80px;border-radius:10px;background-size:auto 80px;background-position:center}</style>${[own, one].map((x) => `<i style="background-image:url(data:image/png;base64,${x.toString("base64")})"></i>`).join("")}`));
  }
  if (!look) {
    await pieces(b);
    fs.writeFileSync(path.join(ROOT, "src/play/link.jpg"), await b.draw(play(), { type: "jpeg", quality: 86 }));
  }
  await b.close();
})();
module.exports = { TEAMS, W, H, BAND, FOOT };
