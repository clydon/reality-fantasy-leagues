// Dev-only test bank: one episode at a time (src/new/show/step-through.tsx; the user's pick A with Up to… and air dates, 2026-11-17), and
// catching up as the user did it on Below Deck (2026-12-22: src/new/show/reveal.tsx, start-card.tsx, tonight/strip.tsx, tonight/words.ts,
// watch-return.tsx), on step-fixture.js's couch through the real routes and pages at a phone's size. What it asserts, per situation:
//   words     Tonight with some to watch: the headline about you ("7 to watch", one "One to watch · Aired …", none seen, up to date as it
//             was; never "is out" or "behind"), one button that says what it's for ("Watch Episode 5"), "I've seen it" beside "I've seen up
//             to…" (the first alone with one out), and the show's bar on another tab in the same words
//   run       I've seen up to… Ep 7, Recap Ep 5 to 7: one story a tap at a time. The head says the show and the episode on every slide, and
//             which of how many; each next episode opens on its own title card; no button between them; a tap at the left goes back, across
//             episodes too, and nothing is read twice; its end is Watch Episode 8, your GIF and Back; the mark is 7 and no Not yet is
//             written; Tonight comes back whole (nothing left half shown)
//   one       I've seen it: one recap, ending on Watch the next one
//   ten       ten in a row, to its end; and the keys and a swipe go on and back
//   leave     Skip all leaves the lot, with nothing offered again; the phone's Back partway offers what's left, and plays it from there; Undo
//             on "You're through Episode 7" closes it and puts the mark back; the next one's name beside the marks skips the rest of this one
//   reload    the page loaded again partway, on a recap in turn and on a player's reveal: the same card, nothing more revealed, and the phone's
//             Back a card at a time from there, then Tonight, with no press that does nothing; not past where you are (somebody else's mark)
//   end       how a reveal ends, as somebody who plays and somebody who watches: Watch the yellow; a move due the yellow, Watch under it; nothing
//             to watch, no yellow at all. Back is plain words where there's something else. Back from Watch's page is the card it was on
//   slow      a recap that takes its time: the next episode's card at once, taps meanwhile skip nothing; one that fails says so, Try again
//   tiles     every episode seen has something of its night on the strip, wide and slim: the standout, the write-up's person, the title, the
//             episode itself; who left; never a guess between two Chrises, never "Nobody left" on a show nobody leaves; past the mark, nothing
//   results   an episode with a write-up and no results; the same one once its results come: a moment, then someone leaving
//   quiet     a night nobody left on ZT Traitors: said, small, with something of the night
//   bar       a watch along started and left goes by itself when its episode is said to be seen, here or on another phone, its clock
//             running; one put on again, having seen it, stays
//   play-2    sam plays ZT Survivor, through 3 with results in for 4 and 5: Reveal Ep 4 to 5 in turn, one tap at a time, each written once,
//             nothing asked again. Ep 4 alone: Watch Episode 5 is the yellow at its end, and a double tap on that reveals nothing
//   play-due  the same with a Survival Pool too, sam's pick for Ep 5 not made: revealing Ep 5 would lock it, so the run stops at Ep 4's end,
//             the pick first, nothing past it on a tap, Watch Episode 5 under it, revealing nothing; with the pick in, it goes on
//   live      riley keeps up live (keep_up 'ask'): two out, no card, and I've seen it opens the guard; one out, Live's card asks about it
// Needs: the app on :3000 (npm run dev; BASE= for another). Brings the fixture up as each situation needs and takes it down (zt-st-
// rows only; it runs beside the zt_nd couch). Run: node scripts/dev-test/check-step-through.js [--only=<regex on the situation>] [--keep]
//   [--width=390 --height=844] [--motion=reduce|on] [--shots=<dir>: each end and each reload, as a picture]
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");
const fx = require("./step-fixture");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const ONLY = opt("only", null);
const W = Number(opt("width", 390));
const H = Number(opt("height", 844));
const MOTION = opt("motion", "reduce");
const SHOTS = opt("shots", null);
const want = (id) => !ONLY || new RegExp(ONLY).test(id);
let bad = 0;
const check = (ok, what, extra = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok ? "" : ` ${typeof extra === "string" ? extra : JSON.stringify(extra)}`}`);
  if (!ok) bad++;
};
const sheet = '[role="dialog"]:not([aria-hidden="true"])';
const stage = `${sheet} [data-stage]`;
const DATE = /\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun), (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{1,2}\b/;

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const byName = `(SELECT id FROM "user" WHERE username = $1)`;
  const follow = async (who, season) => (await pool.query(`SELECT seen_through, not_yet FROM show_follows WHERE user_id = ${byName} AND season_id = $2`, [fx.username(who), season])).rows[0];
  const setMark = (who, season, n) => pool.query(`UPDATE show_follows SET seen_through = $3, not_yet = NULL WHERE user_id = ${byName} AND season_id = $2`, [fx.username(who), season, n]);

  /** Tonight, its first paint done: the strip up, the page's reads in. */
  const whole = async (s) => {
    await s.page.locator("[data-season-strip] [data-ep]").first().waitFor({ timeout: 60000 });
    await s.quiet();
    await s.page.waitForTimeout(500);
  };
  const tonight = async (who, season) => {
    const s = await open({ user: fx.username(who), pass: fx.PASSWORD, motion: MOTION, width: W, height: H, keep: true });
    // Every recap read, or reveal written, by episode.
    s.reads = [];
    s.page.on("request", (r) => r.method() === "POST" && /\/reveal$/.test(new URL(r.url()).pathname) && s.reads.push(JSON.parse(r.postData()).episode));
    await s.page.goto(`${BASE}/show/${season}/tonight`);
    await whole(s);
    return s;
  };
  const said = async (p, sel) => (await p.locator(sel).first().innerText({ timeout: 4000 }).catch(() => "")).replace(/\s+/g, " ").trim();
  const shot = async (p, name) => {
    if (!SHOTS) return;
    fs.mkdirSync(SHOTS, { recursive: true });
    await p.waitForTimeout(500);
    await p.screenshot({ path: path.join(SHOTS, `${name}-${W}.png`) });
  };
  const answer = (p) => said(p, "[data-a2-answer]");
  const count = (p, sel) => p.locator(sel).count();
  const errors = (s) => s.errors.filter((e) => !/tmdb|CORS|DevTools|ERR_FAILED|HMR/i.test(e));

  const pickUpTo = async (p, n) => {
    await p.locator("[data-start-upto]").click();
    await p.locator("[data-step-picker]").waitFor({ timeout: 8000 });
    await p.locator(`[data-step-picker] [data-episode="${n}"]`).click();
    // (As a person would: a tap where the last one was, within half a second, is a double tap's second, and Yes ignores it.)
    await p.waitForTimeout(700);
  };
  const up = (p) =>
    p.locator(`${sheet} [data-beat]:not([aria-busy])`).first().waitFor({ timeout: 30000 }).catch(async (e) => {
      await shot(p, "stuck");
      throw e;
    });
  const recapUpTo = async (p, n) => {
    await pickUpTo(p, n);
    await p.locator("[data-step-recap]").click();
    await up(p);
  };

  /** On a show you play, everything through `n` revealed in turn: from the Start card (or Seen it?) by its picker; its button's words. */
  const inTurn = async (p, n) => {
    if (await count(p, "[data-start-upto]")) await pickUpTo(p, n);
    else {
      await p.locator("[data-seen-it-yes]").click();
      await p.locator("[data-step-guard-pick]").click();
      await p.locator(`[data-step-picker] [data-episode="${n}"]`).click();
      await p.waitForTimeout(700);
    }
    const words = await said(p, "[data-step-recap]");
    await p.locator("[data-step-recap]").click();
    await up(p);
    return words;
  };

  /** The slide on screen: its head, which it is, its words and the buttons under it; null with no reveal up. */
  const slide = (p) =>
    p.evaluate(() => {
      const d = [...document.querySelectorAll('[role="dialog"]:not([aria-hidden="true"])')].find((x) => x.querySelector("[data-stage], [data-night]"));
      if (!d) return null;
      const words = (e) => e?.innerText.replace(/\s+/g, " ").trim() ?? "";
      return {
        head: words(d.querySelector("[data-reveal-head], [data-night-head]")),
        beat: d.querySelector("[data-beat]")?.dataset.beat,
        busy: !!d.querySelector("[data-beat][aria-busy]"),
        text: words(d.querySelector("[data-stage], [data-night]")),
        buttons: [...d.querySelectorAll("button:not([data-stage]):not([data-row-of]):not([data-col]):not([data-next]):not([data-back])")].map(words).filter(Boolean),
      };
    });
  /** The buttons that lead somewhere: without the bar's own and your GIF. */
  const ways = (x) => x.buttons.filter((b) => !/^(Skip|Skip all|Close)$|GIF|^Episode \d+$/.test(b));
  const epOf = (x) => Number(/EPISODE (\d+)/i.exec(x.head)?.[1]);
  /** A tap at `x` of the slide's width, as a thumb's: at its top. On one of the night's own pages it's Next, or Back. */
  const tap = async (p, x = 0.7) => {
    if (await count(p, `${sheet} [data-night]`)) {
      const by = p.locator(`${sheet} [data-night] ${x < 0.3 ? "[data-back]" : "[data-next]"}`).last();
      // (Its last has the end's buttons: Reveal the next one where several were asked for, and nothing else here goes on by itself.)
      const more = p.locator(`${sheet} [data-night]:not(:has([data-reveal-move])) [data-reveal-next]`);
      if (await by.count()) await by.click();
      else if (x >= 0.3 && (await more.count())) await more.first().click();
      await p.waitForTimeout(550);
      return;
    }
    const b = await p.locator(stage).first().boundingBox();
    await p.mouse.click(b.x + b.width * x, b.y + 8);
    await p.waitForTimeout(550);
  };
  /** On through every slide to the end: what each was. */
  const through = async (p, most = 60, done = (x) => x.buttons.some((b) => /^Back to /.test(b))) => {
    const seen = [];
    for (let i = 0; i < most; i++) {
      await up(p);
      const x = await slide(p);
      seen.push(x);
      if (done(x)) break;
      await tap(p);
    }
    return seen;
  };
  /** Taps while the head still says `re` (twelve at most). */
  const tapWhile = async (p, re, x) => {
    for (let i = 0; i < 12; i++) {
      const now = await slide(p);
      if (!now || !re.test(now.head)) return now;
      await tap(p, x);
    }
    return slide(p);
  };
  const back = async (s) => {
    await s.page.locator(`${sheet} [data-reveal-back]`).click();
    await s.page.waitForTimeout(1500);
    await s.quiet();
  };

  /** The season strip's boxes: the wide one (Tonight) or the slim (the other tabs). */
  const boxes = (p, wide = true) =>
    p.locator(wide ? "[data-season-strip] [data-ep]" : "[data-season-strip] [data-strip-ep]").evaluateAll(
      (els, w) =>
        els.map((e) => {
          const b = w ? e.querySelector("[data-box]") : e;
          return {
            n: Number(w ? e.dataset.ep : e.dataset.stripEp),
            kind: b?.dataset.box ?? null,
            text: (b?.innerText ?? e.innerText).replace(/\s+/g, " ").trim(),
            label: (b ?? e.querySelector("[aria-label]"))?.getAttribute("aria-label") ?? "",
            photo: !!b?.querySelector("img"),
            painted: b ? getComputedStyle(b).backgroundColor : null,
          };
        }),
      wide
    );
  const NONE = /^(watched|nobody left)?$/i;

  const FIX = { aired: 11, seen: 8, count: 14, yacht: 4 };
  let ids = null;
  const fixture = async (o = FIX) => (ids = await fx.up(pool, o));

  try {
    if (["words", "run", "one", "ten", "leave", "reload", "slow", "tiles", "results", "bar"].some(want)) await fixture();
    let Y = ids?.yachtSeasonId;

    if (want("words")) {
      let s = await tonight("riley", Y);
      const card = (p) => said(p, "[data-start-card]");
      let a = await answer(s.page);
      let c = await card(s.page);
      check(/^7 to watch/i.test(a) && /Watched Ep 4/.test(a), "words: seven waiting: 7 to watch, Watched Ep 4", a);
      check(!/is out|are out|behind/i.test(a), "words: nothing about the show being out, or you being behind", a);
      check(/^Watch Episode 5/i.test(c) && (await said(s.page, "[data-start-seen]")) === "I’ve seen it" && (await said(s.page, "[data-start-upto]")) === "I’ve seen up to…", "words: Watch Episode 5, I've seen it, I've seen up to…", c);
      check(!/catch up|watched some|already watched|start watching/i.test(c) && (await count(s.page, "[data-start-go] svg.lucide-tv")) === 1, "words: none of the old ones, and nothing that looks as if it plays here", c);
      await s.page.goto(`${BASE}/show/${Y}/games`);
      await s.page.locator('[data-progress-compact] [data-progress-next-watch="5"]').waitFor({ timeout: 20000 });
      const bar = await said(s.page, "[data-progress-compact]");
      check(/Watched Ep 4 7 to watch/.test(bar) && /Watch Ep 5 Seen it/.test(bar) && !/Up next|behind|are out/.test(bar), "words: the bar on another tab says the same, with Watch Ep 5 and Seen it", bar);
      await s.close();

      await setMark("riley", Y, 10);
      s = await tonight("riley", Y);
      a = await answer(s.page);
      check(/^One to watch/i.test(a) && /Aired \S+/.test(a) && !/airs/.test(a), "words: one waiting: One to watch, and when it aired", a);
      check(/^Watch Episode 11/i.test(await card(s.page)) && (await count(s.page, "[data-start-seen]")) === 1 && (await count(s.page, "[data-start-upto]")) === 0, "words: with one out, I've seen it alone", await card(s.page));
      await s.close();

      await setMark("riley", Y, 0);
      s = await tonight("riley", Y);
      a = await answer(s.page);
      check(/^11 to watch/i.test(a) && /You haven.t started/.test(a) && /^Watch Episode 1\b/i.test(await card(s.page)), "words: nothing seen: 11 to watch, You haven't started, Watch Episode 1", `${a} | ${await card(s.page)}`);
      await s.close();

      await setMark("riley", Y, 11);
      s = await tonight("riley", Y);
      a = await answer(s.page);
      check(/^Ep 12 · \w{3} 8 PM/i.test(a) && /In \d days · Watched Ep 11/.test(a) && (await count(s.page, "[data-start-card]")) === 0, "words: up to date: as it was, Ep 12 and when", a);
      check(errors(s).length === 0, "words: no page errors", errors(s).slice(0, 2));
      await s.close();
      await setMark("riley", Y, 4);
    }

    if (want("run")) {
      const s = await tonight("riley", Y);
      const p = s.page;
      await pickUpTo(p, 7);
      check(/Seen up to which\?/i.test(await said(p, sheet)), "run: I've seen up to… opens the picker: Seen up to which?", await said(p, sheet));
      const rows = await p.locator("[data-step-picker] [data-episode]:enabled").evaluateAll((e) => e.map((x) => x.dataset.episode).join());
      const was = await said(p, "[data-step-was]");
      check(rows === "4,5,6,7,8,9,10,11" && DATE.test(was), "run: from where you are to 11, the one tapped with its air date", { rows, was });
      check(/Recap Ep 5 to 7/.test(await said(p, "[data-step-recap]")) && /Skip to Ep 7/.test(await said(p, "[data-step-skip]")), "run: Recap Ep 5 to 7, or Skip to Ep 7");
      await p.locator("[data-step-recap]").click();
      await up(p);
      await p.waitForTimeout(400);
      // The toast that says how far you are stands clear of the card's words.
      const toast = await p.locator("[data-toast]").first().boundingBox();
      const words = await p.locator("[data-reveal-opener] h2").boundingBox();
      check(!!toast && !!words && (toast.y + toast.height <= words.y + 1 || toast.y >= words.y + words.height), "run: You're through Episode 7 (Undo) never covers the card's words", { toast, words });
      const all = await through(p);
      check(all.every((x) => /^ZT YACHT (?:SEASON )?13 EPISODE \d+ \d of 3$/i.test(x.head)), "run: every slide says the show, the episode and which of 3", all.map((x) => x.head));
      const order = all.map(epOf);
      check(order.join() === [...order].sort((x, y) => x - y).join() && [...new Set(order)].join() === "5,6,7", "run: 5, 6, 7, in one story", order);
      check(!all.some((x) => x.buttons.some((b) => /recap$|seen Ep|too$/i.test(b))), "run: no button between them, none about Ep 8", all.map((x) => x.buttons));
      const cards = all.filter((x) => x.beat === "open");
      check(
        cards.length === 3 && /^LAST TIME ON ZT YACHT EPISODE 5 Who.s in Charge\? · /i.test(cards[0].text) && /^EPISODE 6 Dead in the Water · /i.test(cards[1].text) && /^EPISODE 7 Smoke and Mirrors · /i.test(cards[2].text) && cards.every((c) => DATE.test(c.text)),
        "run: each opens on its own card: the episode, its title, its night",
        cards.map((c) => c.text)
      );
      const end = all.at(-1);
      check(ways(end).join() === "Watch Episode 8,Back to ZT Yacht" && end.buttons.includes("Your GIF"), "run: its end is Watch Episode 8, your GIF and Back", end.buttons);
      const slots = all.filter((x) => x.buttons.includes("Your GIF")).map(epOf);
      check(slots.join() === "5,6,7", "run: each episode's last slide has your GIF slot for it", slots);
      // Back across them, and on again.
      const before = await tapWhile(p, /EPISODE 7/i, 0.1);
      check(epOf(before) === 6 && before.beat !== "open" && before.buttons.includes("Your GIF"), "run: a tap at the left goes back, across to Ep 6's last slide", before);
      await tap(p);
      const again = await slide(p);
      check(epOf(again) === 7 && again.beat === "open", "run: and on again to Ep 7's card", again);
      check(s.reads.join() === "5,6,7", "run: each read once, going back reads nothing", s.reads);
      await through(p);
      await back(s);
      const f = await follow("riley", Y);
      check(f.seen_through === 7 && f.not_yet === null, "run: the mark is 7, and Back answered nothing", f);
      const shown = await p.evaluate(() =>
        [...document.querySelectorAll("[data-a2-answer] > *, [data-a2-couch]")].map((e) => {
          let o = 1;
          for (let x = e; x && x !== document.body; x = x.parentElement) o *= +getComputedStyle(x).opacity;
          return [e.innerText.replace(/\s+/g, " ").slice(0, 40), Math.round(o * 100)];
        })
      );
      check(shown.length >= 3 && shown.every(([, o]) => o === 100), "run: Tonight comes back whole, every line of it", shown);
      check(/^4 to watch/i.test(await answer(p)) && errors(s).length === 0, "run: then 4 to watch, no page errors", [await answer(p), ...errors(s).slice(0, 2)]);
      await s.close();
      await setMark("riley", Y, 4);
    }

    if (want("one")) {
      const s = await tonight("riley", Y);
      await s.page.locator("[data-start-seen]").click();
      await s.page.locator("[data-step-guard]").waitFor({ timeout: 8000 });
      check(/Seen Ep 5\?/i.test(await said(s.page, sheet)) && (await count(s.page, "[data-step-guard-pick]")) === 1, "one: I've seen it asks about Ep 5, Up to… beside Yes", await said(s.page, sheet));
      await s.page.locator("[data-step-guard-yes]").click();
      const all = await through(s.page);
      check(all.every((x) => /^ZT YACHT (?:SEASON )?13 EPISODE 5$/i.test(x.head)), "one: every slide says Episode 5, with no count", all.map((x) => x.head));
      check(ways(all.at(-1)).join() === "Watch Episode 6,Back to ZT Yacht", "one: its end is Watch Episode 6, then Back", all.at(-1).buttons);
      check((await follow("riley", Y)).seen_through === 5, "one: the mark moved one");
      await s.close();
      await setMark("riley", Y, 4);
    }

    if (want("ten")) {
      await setMark("riley", Y, 1);
      const s = await tonight("riley", Y);
      const p = s.page;
      await recapUpTo(p, 11);
      const all = await through(p, 80);
      const eps = [...new Set(all.map(epOf))];
      check(eps.join() === "2,3,4,5,6,7,8,9,10,11" && /10 of 10$/.test(all.at(-1).head), "ten: Ep 2 to 11 in one story", eps);
      check(s.reads.join() === "2,3,4,5,6,7,8,9,10,11", "ten: each read once", s.reads);
      await p.keyboard.press("ArrowLeft");
      await p.waitForTimeout(400);
      const k = await slide(p);
      await p.keyboard.press("ArrowRight");
      await p.waitForTimeout(400);
      check(k.beat !== all.at(-1).beat && (await slide(p)).beat === all.at(-1).beat, "ten: the arrow keys go back and on", k.beat);
      // A swipe right, from its first card, to the episode before.
      for (let i = 0; i < 6 && (await slide(p)).beat !== "open"; i++) await tap(p, 0.1);
      const b = await p.locator(stage).first().boundingBox();
      await p.mouse.move(b.x + 120, b.y + 300);
      await p.mouse.down();
      await p.mouse.move(b.x + 280, b.y + 305, { steps: 6 });
      await p.mouse.up();
      await p.waitForTimeout(500);
      check(epOf(await slide(p)) === 10, "ten: a swipe goes back across them too", await slide(p));
      await s.close();
      await setMark("riley", Y, 4);
    }

    if (want("leave")) {
      let s = await tonight("riley", Y);
      await recapUpTo(s.page, 7);
      await tap(s.page);
      await s.page.locator("[data-reveal-skip-all]").click();
      await s.page.waitForTimeout(1200);
      check((await slide(s.page)) === null && (await count(s.page, "[data-left-reveal]")) === 0 && (await follow("riley", Y)).seen_through === 7, "leave: Skip all leaves the lot, nothing offered again");
      await s.close();

      await setMark("riley", Y, 4);
      s = await tonight("riley", Y);
      await recapUpTo(s.page, 7);
      await tapWhile(s.page, /EPISODE 5/i);
      // The phone's Back is a card at a time, across episodes too, until there's none before it: then it leaves.
      await s.page.goBack();
      await s.page.waitForTimeout(700);
      check(epOf(await slide(s.page)) === 5, "leave: the phone's Back on Ep 6's first card is Ep 5's last", await slide(s.page));
      for (let i = 0; i < 30 && (await slide(s.page)); i++) {
        await s.page.goBack();
        await s.page.waitForTimeout(500);
      }
      check(/Ep 6 to 7 · you left them early/.test(await said(s.page, "[data-left-reveal]")), "leave: and from the first, out, with what you hadn't got to offered", await said(s.page, "[data-left-reveal]"));
      await s.page.locator("[data-left-reveal-watch]").click();
      await up(s.page);
      check(/EPISODE 6 1 of 2$/i.test((await slide(s.page)).head), "leave: and plays them from there", (await slide(s.page)).head);
      await s.close();

      await setMark("riley", Y, 4);
      s = await tonight("riley", Y);
      await recapUpTo(s.page, 7);
      await s.page.waitForTimeout(700);
      await s.page.locator("[data-toast] button", { hasText: "Undo" }).click();
      await s.page.waitForTimeout(1500);
      check((await slide(s.page)) === null && (await follow("riley", Y)).seen_through === 4, "leave: Undo closes it and puts the mark back", await follow("riley", Y));
      await recapUpTo(s.page, 7);
      await s.page.waitForTimeout(600);
      await s.page.locator("[data-run-next]").click();
      await up(s.page);
      const six = await slide(s.page);
      check(/EPISODE 6 2 of 3$/i.test(six.head) && six.beat === "open", "leave: Episode 6 beside the marks skips the rest of Ep 5's", six);
      await s.close();
      await setMark("riley", Y, 4);
    }

    if (want("reload")) {
      /** The page loaded again on the card it's on: the same card, then the phone's Back from there, a card at a time, to Tonight. */
      const again = async (s, label, { taps, mark, run = false }) => {
        const p = s.page;
        for (let i = 0; i < taps; i++) await tap(p);
        const on = await slide(p);
        await shot(p, `${label}-1-before`);
        const reads = s.reads.length;
        await p.reload();
        await p.locator(stage).first().waitFor({ timeout: 20000 }).catch(() => {});
        await up(p).catch(() => {});
        await p.waitForTimeout(700);
        await shot(p, `${label}-2-loaded-again`);
        const now = await slide(p);
        check(now?.beat === on.beat && now?.head === on.head, `reload: ${label}, the card it was on`, { was: [on.head, on.beat], now: now && [now.head, now.beat] });
        check((await mark()).every((x) => x) && s.reads.slice(reads).every((n) => n === epOf(on) || (run && n === epOf(on) + 1)), `reload: ${label}, nothing more is revealed`, s.reads.slice(reads));
        const went = [now?.beat ?? "Tonight"];
        for (let i = 0; i <= taps && went.at(-1) !== "Tonight"; i++) {
          await p.goBack({ waitUntil: "commit" }).catch(() => {});
          await p.waitForTimeout(900);
          went.push((await slide(p))?.beat ?? "Tonight");
          await shot(p, `${label}-${3 + i}-back`);
        }
        check(went.every((x, i) => !i || x !== went[i - 1]) && went.length === taps + 2, `reload: ${label}, every Back does something`, went);
        return went;
      };
      const S = ids.survivorSeasonId;
      let s = await tonight("riley", Y);
      await recapUpTo(s.page, 7);
      await again(s, "a recap's next episode", { taps: 2, run: true, mark: async () => [(await follow("riley", Y)).seen_through === 7] });
      // The second of them, its first card: the step back from there is the episode before's last.
      await s.close();
      await setMark("riley", Y, 4);
      s = await tonight("riley", Y);
      await recapUpTo(s.page, 7);
      await tapWhile(s.page, /EPISODE 5/i);
      await s.page.reload();
      await up(s.page).catch(() => {});
      await s.page.waitForTimeout(700);
      const six = await slide(s.page);
      check(/EPISODE 6 2 of 3$/i.test(six?.head ?? "") && six.beat === "open", "reload: between two of a run, the one it was on, and which of how many", six);
      await s.page.goBack({ waitUntil: "commit" }).catch(() => {});
      await s.page.waitForTimeout(1500);
      check(epOf((await slide(s.page)) ?? { head: "" }) === 5, "reload: and Back is the one before it", await slide(s.page));
      await s.close();
      await setMark("riley", Y, 4);

      // (`link`: from Home or a push, its address says the episode.)
      for (const [taps, link] of [[2, false], [2, true], [0, false]]) {
        await setMark("sam", S, 3);
        await pool.query(`UPDATE league_memberships SET results_seen_through = 3 WHERE user_id = ${byName} AND results_seen_through > 3`, [fx.username("sam")]);
        s = await tonight("sam", S);
        if (link) await s.page.goto(`${BASE}/show/${S}/tonight?page=reveal&ep=4&watched=1`);
        else {
          await s.page.locator("[data-seen-it-yes], [data-start-seen]").first().click();
          await s.page.locator("[data-step-guard-yes]").click();
        }
        await up(s.page);
        await s.page.waitForTimeout(1200);
        await again(s, `a player's card ${taps + 1}${link ? " by a link" : ""}`, { taps, mark: async () => [(await follow("sam", S)).seen_through === 4] });
        check(errors(s).length === 0, "reload: no page errors", errors(s).slice(0, 2));
        await s.close();
      }
      // The same entry, where that's not been seen: nothing plays.
      s = await tonight("sam", S);
      await s.page.evaluate(() => history.replaceState({ ...history.state, gysPlace: { season: location.pathname.split("/")[2], n: 5, replay: false, card: { key: "out", i: 2, opened: null }, asked: { season: location.pathname.split("/")[2], n: 5, replay: false } } }, "", "?page=reveal"));
      await s.page.reload();
      await whole(s);
      await s.page.waitForTimeout(2000);
      check((await slide(s.page)) === null && !s.reads.length && (await follow("sam", S)).seen_through === 4, "reload: on an episode that's not been seen here, Tonight and nothing revealed", { reads: s.reads, at: (await slide(s.page))?.head });
      await s.close();
    }

    if (want("end")) {
      const yellows = (p) => p.locator(`${sheet} button:visible`).evaluateAll((es) => es.filter((e) => getComputedStyle(e).backgroundColor === getComputedStyle(Object.assign(document.body.appendChild(document.createElement("i")), { className: "bg-chyron" })).backgroundColor).map((e) => e.innerText.replace(/\s+/g, " ").trim()));
      const plain = (p) => p.locator(`${sheet} [data-reveal-back]`).evaluate((e) => /, 0\)$/.test(getComputedStyle(e).backgroundColor) && getComputedStyle(e).outlineStyle === "none");
      const one = async (s) => {
        await s.page.locator("[data-seen-it-yes], [data-start-seen]").first().click();
        const yes = s.page.locator("[data-step-guard-yes], [data-watched-sheet] [data-reveal-yes]").first();
        // (Two taps within half a second are one.)
        if (await yes.waitFor({ timeout: 5000 }).then(() => true, () => false)) await s.page.waitForTimeout(700), await yes.click();
        await up(s.page);
        const all = await through(s.page, 30);
        await s.page.waitForTimeout(1500);
        return all;
      };
      for (const pick of ["in", "missing"]) {
        await fixture({ ...FIX, pool: pick });
        const s = await tonight("sam", ids.survivorSeasonId);
        await one(s);
        const end = await slide(s.page);
        await shot(s.page, pick === "in" ? "end-watch" : "end-move");
        const bs = end.buttons.filter((b) => !/^Skip/.test(b));
        if (pick === "in") check(bs.join(" | ") === "Watch Episode 5 | Your GIF | Share | Back to ZT Survivor", "end: with another episode, Watch, your GIF, Share, Back", bs);
        else check(/Ep 5|Pick/.test(bs[0]) && bs.slice(1).join(" | ") === "Watch Episode 5 | Your GIF | Share | Back to ZT Survivor", "end: with a pick due, that, then Watch, your GIF, Share, Back", bs);
        const loud = await yellows(s.page);
        check(loud.length === 1 && loud[0] === bs[0] && (await plain(s.page)), "end: the first is the one yellow, and Back is plain words", { loud });
        if (pick === "in") {
          await s.page.waitForTimeout(700);
          await s.page.locator(`${sheet} [data-watch-next="5"]`).click();
          await s.page.waitForTimeout(2500);
          const off = s.page.url();
          await s.page.goBack({ waitUntil: "commit" }).catch(() => {});
          await s.page.waitForTimeout(3500);
          check(/page=watch&ep=5/.test(off) && (await slide(s.page))?.beat === end.beat, "end: Watch opens the episode's own page, and Back from it is the card you left", { off, now: (await slide(s.page))?.beat, was: end.beat });
        } else {
          // Ep 5 seen too, and nothing after it.
          await s.page.locator(`${sheet} [data-reveal-back]`).click();
          await s.page.waitForTimeout(1000);
        }
        check(errors(s).length === 0, "end: no page errors", errors(s).slice(0, 2));
        await s.close();
      }
      // The last there is: as somebody who plays (no pick to make: no pool), and somebody who watches.
      Y = (await fixture()).yachtSeasonId;
      let s = await tonight("sam", ids.survivorSeasonId);
      await inTurn(s.page, 5);
      await through(s.page, 40, (x) => /2 of 2\b/i.test(x.head) && x.buttons.some((b) => /^Back to /.test(b)));
      await s.page.waitForTimeout(1500);
      const last = (await slide(s.page)).buttons.filter((b) => !/^Skip/.test(b));
      await shot(s.page, "end-last");
      const next = await said(s.page, `${sheet} [data-reveal-move], ${sheet} [data-watch-next]`);
      if (next) console.log("  (something's next for sam after Ep 5)", last.join(" | "));
      else check((await yellows(s.page)).length === 0 && !(await plain(s.page)) && last.join(" | ") === "Your GIF | Share | Back to ZT Survivor", "end: with nothing to watch or do, no yellow, and Back is a button", last);
      await s.close();
      for (const [mark, want] of [[4, "Watch Episode 6 | Your GIF | Back to ZT Yacht"], [10, "Your GIF | Back to ZT Yacht"]]) {
        await setMark("riley", Y, mark);
        s = await tonight("riley", Y);
        await one(s);
        const w = (await slide(s.page)).buttons.filter((b) => !/^Skip/.test(b));
        await shot(s.page, mark === 4 ? "end-watcher" : "end-watcher-last");
        check(w.join(" | ") === want, `end: somebody who watches, Ep ${mark + 1}: the same`, w);
        check((await yellows(s.page)).join() === (mark === 4 ? "Watch Episode 6" : "") && (await plain(s.page)) === (mark === 4), "end: and Watch the one yellow, or none", await yellows(s.page));
        await s.close();
      }
      await setMark("riley", Y, 4);
    }

    if (want("slow")) {
      let s = await tonight("riley", Y);
      let p = s.page;
      await p.route(/\/reveal$/, async (r) => {
        if (JSON.parse(r.request().postData()).episode === 6) await new Promise((ok) => setTimeout(ok, 6000));
        return r.continue();
      });
      await recapUpTo(p, 6);
      const card = await tapWhile(p, /EPISODE 5/i);
      check(card.busy && /^EPISODE 6 .*Loading/i.test(card.text) && DATE.test(card.text), "slow: the next episode's card at once, its night on it, loading", card);
      await tap(p);
      await tap(p);
      await up(p);
      const six = await slide(p);
      check(six.beat === "open" && /^EPISODE 6 Dead in the Water/i.test(six.text), "slow: taps while it loads skip nothing, and its title comes in place", six);
      await s.close();

      await setMark("riley", Y, 4);
      s = await tonight("riley", Y);
      p = s.page;
      let off = true;
      await p.route(/\/reveal$/, (r) => (off && JSON.parse(r.request().postData()).episode === 6 ? r.fulfill({ status: 500, contentType: "application/json", body: "{}" }) : r.continue()));
      await recapUpTo(p, 6);
      await tapWhile(p, /EPISODE 5/i);
      await p.locator("[data-reveal-retry]").waitFor({ timeout: 10000 });
      const err = await slide(p);
      check(/didn.t load/i.test(err.text) && !/500/.test(err.text) && err.buttons.includes("Close") && err.buttons.includes("Try again"), "slow: one that won't come says so in words, with Try again and a way out", err);
      off = false;
      await p.locator("[data-reveal-retry]").click();
      await p.waitForTimeout(300);
      await up(p);
      check(/^EPISODE 6 Dead in the Water/i.test((await slide(p)).text), "slow: Try again brings it", await slide(p));
      await s.close();
      await setMark("riley", Y, 4);
    }

    if (want("tiles")) {
      await setMark("riley", Y, 11);
      let s = await tonight("riley", Y);
      const seen = (await boxes(s.page)).filter((b) => b.n <= 11);
      const by = Object.fromEntries(seen.map((b) => [b.n, b]));
      check(seen.length === 11 && seen.every((b) => b.kind && !NONE.test(b.text)), "tiles: every episode seen has something of its night on it", seen);
      check(by[1].kind === "standout" && by[1].text === "Moe Received praise" && by[1].photo, "tiles: the night's biggest moment and who", by[1]);
      check(by[4].kind === "about" && by[4].text === "Matt took Alex's bosun position" && by[4].photo, "tiles: results that say only nobody left: the headline's person, in its words", by[4]);
      check(by[5].kind === "about" && by[5].text === "Matt celebrated becoming bosun" && by[5].photo, "tiles: a write-up, no results and no headline: its first line's person", by[5]);
      check(by[6].kind === "title" && /Dead in the Water/i.test(by[6].text) && by[7].kind === "title" && /Smoke and Mirrors/i.test(by[7].text), "tiles: a write-up that names nobody, and none at all: the title", [by[6], by[7]]);
      check(by[8].kind === "title" && /^Episode 8$/i.test(by[8].text), "tiles: nothing known: the episode itself, set as a title", by[8]);
      check(by[9].kind === "out" && by[9].text === "Alex", "tiles: who left, before anything else", by[9]);
      check(by[10].kind === "title" && /Two of a Kind/i.test(by[10].text), "tiles: two Chrises: neither, the title", by[10]);
      check(by[11].kind === "about" && by[11].text === "Kaylee got a pass", "tiles: the part of the headline that names her", by[11]);
      check(!seen.some((b) => /nobody left/i.test(b.text + b.label)), "tiles: never Nobody left on a show nobody leaves", seen.map((b) => b.label));
      check([6, 7, 8, 10].every((n) => !/, 0\)$/.test(by[n].painted) && by[n].painted === by[6].painted), "tiles: a title stands on the show's colour", [6, 7, 8, 10].map((n) => by[n].painted));
      const cut = await s.page.locator("[data-season-strip] [data-box]").evaluateAll((els) =>
        els
          .filter((b) => {
            const o = b.getBoundingClientRect();
            return [...b.querySelectorAll("b, span, small")].some((e) => {
              const r = e.getBoundingClientRect();
              return e.innerText.trim() && (r.right > o.right + 1 || r.bottom > o.bottom + 1 || r.top < o.top - 1);
            });
          })
          .map((b) => b.innerText)
      );
      check(cut.length === 0, "tiles: nothing runs out of its box", cut);
      await s.page.goto(`${BASE}/show/${Y}/episodes`);
      await s.page.locator('[data-season-strip="slim"] [data-strip-ep]').first().waitFor({ timeout: 30000 });
      await s.quiet();
      const slim = (await boxes(s.page, false)).filter((b) => b.n <= 11);
      check(slim.length === 11 && slim.every((b) => b.kind === by[b.n].kind && b.label === by[b.n].label.replace(/\. Show its recap below$/, "")), "tiles: the Episodes tab's strip tells each the same way", slim);
      await s.close();
      // Nothing of one they haven't seen.
      await setMark("riley", Y, 4);
      s = await tonight("riley", Y);
      const later = (await boxes(s.page)).filter((b) => b.n > 4);
      check(later.length === 10 && later.every((b) => !b.kind && !b.photo && !/Charge|Dead|Smoke|Alex|Kaylee|Matt/i.test(b.text + b.label)), "tiles: past the mark, nothing of the episode", later);
      await s.close();
    }

    if (want("results")) {
      await setMark("riley", Y, 5);
      const tile = async () => {
        const s = await tonight("riley", Y);
        const b = (await boxes(s.page)).find((x) => x.n === 5);
        await s.close();
        return b;
      };
      const before = await tile();
      check(before.kind === "about" && /^Matt /.test(before.text), "results: Ep 5, a write-up and no results: its write-up's person", before);
      await fx.result(pool, Y, 5, ["noexit", "", "", ""]);
      await fx.result(pool, Y, 5, ["event", "Rosa Lind", "", "guestPraise"]);
      const after = await tile();
      check(after.kind === "standout" && after.text === "Rosa Received praise", "results: once they come, the night's moment and who", after);
      await pool.query("DELETE FROM season_decisions WHERE season_id = $1 AND episode_number = 5 AND kind = 'noexit'", [Y]);
      await fx.result(pool, Y, 5, ["elimination", "Kaylee Stone", "Quit", ""]);
      const left = await tile();
      check(left.kind === "out" && left.text === "Kaylee", "results: and who left, over everything", left);
      await pool.query("DELETE FROM season_decisions WHERE season_id = $1 AND episode_number = 5", [Y]);
      await setMark("riley", Y, 4);
    }

    if (want("bar")) {
      const s = await tonight("riley", Y);
      const p = s.page;
      // Its start screen, begun ("I'm streaming it"), then left: the bar that brings it back.
      const start = async (n) => {
        await p.locator('[data-start="stream"]').click({ timeout: 20000 });
        await p.locator("[data-watch-start]").waitFor({ state: "detached", timeout: 8000 });
        await p.waitForTimeout(800);
        await p.locator('[data-watch-along] button[aria-label="Close"]').first().click();
        // (Tonight's own button says Rejoin where that's the episode it's about, and there's no bar under it: 1147.)
        await p.locator(`[data-watch-return="${n}"], [data-watch-rejoin="${n}"]`).first().waitFor({ timeout: 8000 });
      };
      const home = async () => {
        await p.goto(`${BASE}/`);
        await p.waitForTimeout(2500);
        await s.quiet();
      };
      await p.locator("[data-start-go]").click();
      await start(5);
      check(/^Rejoin.*\d:\d\d$/is.test((await p.locator('[data-watch-rejoin="5"]').innerText()).trim()) && !(await count(p, "[data-watch-return]")), "bar: Ep 5's watch along started and left: Tonight's button is Rejoin with its clock, and no bar over it");
      await recapUpTo(p, 7);
      await through(p);
      await back(s);
      check((await count(p, "[data-watch-return]")) === 0 && errors(s).length === 0, "bar: gone once Ep 5 is said to be seen, by itself", errors(s).slice(0, 2));
      // Said on another phone: gone here once this one reads again (what it kept is taken for true for a minute: here, two have gone by).
      await p.addInitScript(() => {
        const kept = localStorage.getItem("gys.kept-reads");
        if (kept) localStorage.setItem("gys.kept-reads", kept.replace(/"dataUpdatedAt":(\d+)/g, (_, t) => `"dataUpdatedAt":${t - 120_000}`));
      });
      await p.goto(`${BASE}/show/${Y}/tonight?page=watch&ep=8`);
      await start(8);
      const other = await api({ user: fx.username("riley"), pass: fx.PASSWORD });
      await other.call("PUT", `/api/me/follows/${Y}`, { seenThrough: 9 });
      await home();
      check((await count(p, "[data-watch-return]")) === 0, "bar: said on another phone, gone on this one too");
      // Put on again, having seen it: somebody's watching.
      await p.goto(`${BASE}/show/${Y}/tonight?page=watch&ep=3`);
      await start(3);
      await home();
      check((await count(p, '[data-watch-return="3"]')) === 1, "bar: one put on again stays");
      await s.close();
      await setMark("riley", Y, 4);
    }

    if (want("quiet")) {
      await fixture({ aired: 10, seen: 9, count: 11 });
      const T = ids.traitorsSeasonId;
      await pool.query("DELETE FROM season_decisions WHERE season_id = $1 AND episode_number = 8", [T]);
      await fx.result(pool, T, 8, ["noexit", "", "", ""]);
      await pool.query("INSERT INTO season_episodes (season_id, number, title, source) VALUES ($1, 8, 'The Long Night', 'listing')", [T]);
      const s = await tonight("riley", T);
      const b = (await boxes(s.page)).find((x) => x.n === 8);
      check(b.kind === "title" && /The Long Night/i.test(b.text) && /Nobody left/.test(b.text) && /nobody left/i.test(b.label), "quiet: a night nobody left on a show people leave: said, with its title", b);
      await s.close();
    }

    if (want("play-2")) {
      await fixture();
      let s = await tonight("sam", ids.survivorSeasonId);
      let p = s.page;
      const words = await inTurn(p, 5);
      check(/Reveal Ep 4 to 5 in turn/.test(words), "play-2: the picker offers Reveal Ep 4 to 5 in turn", words);
      let asked = 0;
      const all = [];
      for (let i = 0; i < 40; i++) {
        await up(p);
        const x = await slide(p);
        all.push(x);
        asked += await count(p, "[data-watched-sheet]");
        if (/2 of 2\b/i.test(x.head) && x.buttons.some((b) => /^Back to /.test(b))) break;
        await tap(p);
      }
      check(all.every((x) => /EPISODE [45],? [12] of 2\b/i.test(x.head)), "play-2: every slide says which episode, and which of 2", all.map((x) => x.head));
      check(asked === 0 && s.reads.join() === "4,5" && (await follow("sam", ids.survivorSeasonId)).seen_through === 5, "play-2: on from Ep 4 to Ep 5 with a tap, nothing asked again, each written once", { asked, reads: s.reads });
      const mid = all.find((x) => /1 of 2\b/i.test(x.head) && x.buttons.some((b) => /^Back to /.test(b)));
      check(!!mid && mid.buttons.includes("Share") && mid.buttons.includes("Reveal Episode 5"), "play-2: Ep 4's end keeps Share and the way on", mid?.buttons);
      check(ways(all.at(-1)).filter((b) => !/Share/.test(b)).join() === "Back to ZT Survivor", "play-2: the last one ends on Back: Episode 6 is still to air", all.at(-1).buttons);
      check(errors(s).length === 0, "play-2: no page errors", errors(s).slice(0, 2));
      await s.close();
      // Ep 4 alone, with Ep 5's results in: offered, asked first, and a double tap on it never answers.
      for (const gap of [90, 280]) {
        await fixture();
        const S = ids.survivorSeasonId;
        s = await tonight("sam", S);
        p = s.page;
        await p.locator("[data-seen-it-yes], [data-start-seen]").first().click();
        await p.locator("[data-step-guard-yes]").click();
        await up(p);
        const watch5 = `${sheet} [data-watch-next="5"]`;
        for (let i = 0; i < 20 && !(await count(p, watch5)); i++) await tap(p);
        await p.waitForTimeout(700);
        const paint = (sel) => p.locator(sel).first().evaluate((e) => getComputedStyle(e).backgroundColor);
        const [loud, quiet] = [await paint(watch5), await paint("[data-reveal-back]")];
        if (gap === 90) check(!/, 0\)$/.test(loud) && /, 0\)$/.test(quiet), "play-2: with Ep 5 not said to be seen, Watch is the loud one and Back is plain words", { loud, quiet });
        const at = await p.locator(watch5).boundingBox();
        const [x, y] = [at.x + at.width / 2, at.y + at.height / 2];
        await p.touchscreen.tap(x, y);
        await p.waitForTimeout(gap);
        await p.touchscreen.tap(x, y);
        await p.waitForTimeout(2500);
        check((await follow("sam", S)).seen_through === 4 && /page=watch&ep=5/.test(p.url()) && (await count(p, "[data-watch-start]")) > 0, `play-2: a double tap (${gap} ms) on Watch Episode 5 opens its start screen, reveals nothing and starts nothing`, { ...(await follow("sam", S)), url: p.url() });
        // Said to be seen on Tonight, it reveals.
        await p.goto(`${BASE}/show/${S}/tonight`);
        await whole(s);
        await p.locator('[data-start-seen="5"], [data-seen-it-yes]').first().click();
        const yes = p.locator("[data-step-guard-yes]");
        if (await yes.waitFor({ timeout: 4000 }).then(() => true, () => false)) await yes.click();
        await p.waitForTimeout(2500);
        await up(p);
        check((await follow("sam", S)).seen_through === 5, "play-2: I've seen it, on Tonight, still reveals", await follow("sam", S));
        await s.close();
      }
    }

    if (want("play-due")) {
      for (const pick of [false, true]) {
        await fixture({ ...FIX, pool: pick ? "in" : "missing" });
        const S = ids.survivorSeasonId;
        const s = await tonight("sam", S);
        const p = s.page;
        await inTurn(p, 5);
        const all = await through(p, 40);
        await p.waitForTimeout(2500);
        const end = await slide(p);
        check(epOf(end) === 4 && all.every((x) => epOf(x) === 4), "play-due: Ep 4 plays to its end", all.map((x) => x.head));
        if (!pick) {
          check((await count(p, '[data-reveal-move="Ep 5"]')) === 1 && ways(end)[0] !== "Share", "play-due: with Ep 5's pick to make, it's first", end.buttons);
          await tap(p);
          await tap(p);
          await p.waitForTimeout(1500);
          check(epOf(await slide(p)) === 4 && s.reads.join() === "4" && (await follow("sam", S)).seen_through === 4, "play-due: and a tap goes nowhere: revealing Ep 5 would lock it", { at: (await slide(p)).head, reads: s.reads });
          // The rest of a run a move stopped is to reveal, not to watch: they've said they've seen it (partway-spec.md). It asks first.
          await p.locator(`${sheet} [data-reveal-next="5"]`).click();
          await p.waitForTimeout(1500);
          check((await follow("sam", S)).seen_through === 4 && s.reads.join() === "4", "play-due: Reveal Episode 5 is still there, and asks before it does", s.reads);
        } else {
          await tap(p);
          await p.waitForTimeout(2500);
          await up(p);
          check(epOf(await slide(p)) === 5, "play-due: with it in, a tap goes on to Ep 5", (await slide(p)).head);
        }
        await s.close();
      }
    }

    if (want("live")) {
      await fixture({ aired: 10, seen: 8, count: 11, live: true });
      let s = await tonight("riley", ids.traitorsSeasonId);
      check((await count(s.page, "[data-seen-it]")) === 0 && (await count(s.page, '[data-start-seen="9"]')) === 1, "live: two out, no card over the way in: I've seen it is Ep 9's", await said(s.page, "[data-tonight-action]"));
      await s.page.locator("[data-start-seen]").click();
      await s.page.locator("[data-step-guard]").waitFor({ timeout: 8000 });
      check((await count(s.page, "[data-step-guard-pick]")) === 1, "live: and opens the same guard, Up to… beside Yes");
      await s.close();
      await fixture({ aired: 10, seen: 9, count: 11, live: true });
      s = await tonight("riley", ids.traitorsSeasonId);
      const words = await said(s.page, '[data-seen-it="10"]');
      check(/Episode 10 just aired/.test(words) && /Seen it, show me/.test(words), "live: one out, the card asks about Ep 10", words);
      await s.close();
    }
  } finally {
    if (!args.includes("--keep")) await fx.down(pool);
    await pool.end();
  }
  console.log(bad ? `${bad} FAILED` : "ALL PASS");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
