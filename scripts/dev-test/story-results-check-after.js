// The "after" frames of story-results-check.js (its header says how to run it): the check row, the sheet in each state, a
// mis-tap and its undo, a person, a moment added by hand, names hidden, and with --fix the correction, its toast's Undo and
// "Nothing to fix". Two states the real data can't reach are shown on a changed copy of the real answer (said in their captions).

const CHECK = "**/api/desk/seasons/*/episodes/*/check";

async function run({ page, shot, check, args, season, episode, open, newcomer, pass, width }) {
  const opt = (name) => (args.find((a) => a.startsWith(`--${name}=`)) || "").slice(name.length + 3) || null;
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  const row = page.locator("[data-check-row]");
  await row.waitFor();
  await row.scrollIntoViewIfNeeded();
  await shot("a01-row", "The Episode page now: one new row at the top of Results. One tap, nothing to paste.");
  const rowH = (await row.boundingBox()).height;

  // Checking: the read held back two seconds so the frame can be taken.
  await page.route(CHECK, async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    await new Promise((r) => setTimeout(r, 2000));
    await route.continue();
  });
  await page.locator("[data-check-open]").click();
  await page.locator("[data-check-state='checking']").waitFor();
  const footY = async () => Math.round((await page.locator("[data-sheet-foot]").boundingBox()).y);
  const sheetTop = async () => Math.round((await page.locator("[data-sheet-handle]").boundingBox()).y);
  const [y0, t0] = [await footY(), await sheetTop()];
  await shot("a02-checking", "Checking: the sheet is at its full height at once, the sources named, the button's place already there.");
  await page.locator("[data-check-state='found']").waitFor({ timeout: 90000 });
  await page.unroute(CHECK);
  check((await footY()) === y0 && (await sheetTop()) === t0, "the sheet and its foot don't move when the check lands", `${y0}/${t0} → ${await footY()}/${await sheetTop()}`);
  const title = (await page.locator("[data-check-title]").innerText()).replace(/\s+/g, " ").trim();
  console.log(`INFO  the tally reads: ${title}`);
  await shot("a03-found", `What it found, by person: ${title.toLowerCase()}. Wrong is a solid tag with a cross, Missed a hollow one with a plus. Everything two sources agree on is ticked.`);
  const ticked = () => page.locator("[data-check-state] [role='checkbox'][aria-checked='true']").count();
  const all = await ticked();
  check(all > 0 && (await page.locator("[data-check-correct]").isEnabled()), "differences are ticked and the button is lit", `${all}`);

  // Greyscale: the two marks without colour.
  await page.addStyleTag({ content: "html.zt-grey{filter:grayscale(1)}" });
  await page.evaluate(() => document.documentElement.classList.add("zt-grey"));
  await shot("a04-greyscale", "The same frame in greyscale: Missed and Wrong differ by word, sign, fill and place, not by colour.");
  await page.evaluate(() => document.documentElement.classList.remove("zt-grey"));

  // A mis-tap: a row unticked, then the same tap puts it back.
  const first = page.locator("[data-check-state] [role='checkbox']").first();
  const before = await first.boundingBox();
  await first.click();
  await shot("a05-untick", "A mis-tap: the row dims and keeps its place; the foot says how many are chosen. Nothing has changed anywhere.");
  check((await ticked()) === all - 1 && /of \d+ chosen/.test(await page.locator("[data-check-count]").innerText()), "an unticked row counts in the foot");
  const during = await first.boundingBox();
  check(Math.round(before.y) === Math.round(during.y) && Math.round(before.height) === Math.round(during.height), "an unticked row keeps its place and height");
  await first.click();
  check((await ticked()) === all && (await page.locator("[data-check-count]").count()) === 0, "the same tap ticks it again");

  // The rest of the list.
  await page.locator("[data-check-yourself]").scrollIntoViewIfNeeded();
  await shot("a06-list-end", "The end of the list: what's left alone, the one line for everything that matches, and the by-hand door.");

  // A person: their moments as switches, who said what, and a moment added by hand.
  const who = page.locator("[data-check-person]").first();
  const name = await who.getAttribute("data-check-person");
  await who.locator("button").first().click();
  await page.locator("[data-check-state='person']").waitFor();
  await shot("a07-person", `${name}: every moment in play, each switch set to how it will stand, with which sources said so.`);
  await page.locator("[data-add-moment]").click();
  const add = page.locator("[data-add]").nth(2);
  await add.scrollIntoViewIfNeeded();
  const addY = Math.round((await add.boundingBox()).y);
  await add.click();
  check((await add.getAttribute("aria-checked")) === "true" && Math.round((await add.boundingBox()).y) === addY, "a moment added by hand switches on where it was tapped");
  await shot("a08-add", "Add a moment: the rest of the show's list opens below, for this person only. One tap switches one on, where it is.");
  await add.click();
  check((await add.getAttribute("aria-checked")) === "false", "the same tap takes it off again");
  await add.click();
  await page.locator("[data-check-done]").click();
  await page.locator("[data-check-state='found']").waitFor();
  check((await page.locator("[data-mark='you']").count()) === 1, "back on the list, the hand change is a row of its own, ticked");
  await page.locator("[data-mark='you']").scrollIntoViewIfNeeded();
  await shot("a09-by-you", "Back on the list: the hand change is one more ticked row, marked By you. The one button applies it with the rest.");
  await page.locator("[data-mark='you']").click();

  // Tell players.
  check((await page.locator("[data-tell]").getAttribute("data-tell")) === "off", "Tell players starts off");
  await shot("a10-tell-off", "Tell players off: nobody is notified; each game's History still records it. It's off again every time the sheet opens.");
  await page.locator("[data-tell]").click();
  check((await page.locator("[data-tell]").getAttribute("data-tell")) === "on", "and a tap turns it on");
  await page.locator("[data-tell]").click();

  // The AI's look by hand: the question goes to ChatGPT in a new tab (not opened here), and the panel waits for its link.
  if (args.includes("--ai") || args.includes("--ai=stub")) {
    await page.evaluate(() => {
      window.open = () => ({ location: {}, close() {} });
    });
    await page.locator("[data-check-ask-yourself]").scrollIntoViewIfNeeded();
    await shot("a24-ai-panel", "The last link of the chain: an AI is asked only what the sources don't answer. Two ways, side by side: our bot, or carry the question to ChatGPT yourself.");
    await page.locator("[data-check-ask-yourself]").click();
    await page.locator("[data-check-ai='waiting']").waitFor({ timeout: 30000 });
    await page.locator("[data-check-ai]").scrollIntoViewIfNeeded();
    check((await page.locator("[data-check-open-chatgpt]").getAttribute("href")).startsWith("https://chatgpt.com/"), "Ask ChatGPT yourself parks the question and opens ChatGPT on its short link");
    await shot("a25-ai-waiting", "Ask ChatGPT yourself: ChatGPT opens on a short link (send it there, then tap the link it writes back). The sheet waits; nothing is pasted.");
  }

  // Back and close keep everything; the row says what's waiting.
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
  await row.scrollIntoViewIfNeeded();
  check((await row.getAttribute("data-check-row")) === "waiting" && Math.round((await row.boundingBox()).height) === Math.round(rowH), "closed: the row holds its height and says what's waiting");
  await shot("a11-row-waiting", "Closed without correcting: nothing changed, and the row says what's waiting. Opening it again doesn't read again.");

  if (args.includes("--fix")) {
    await page.locator("[data-check-open]").click();
    await page.locator("[data-check-state='found']").waitFor();
    await page.locator("[data-check-correct]").click();
    await page.locator("[data-check-row='corrected']").waitFor({ timeout: 90000 });
    await shot("a12-corrected", "Corrected, in one go: the toast says so with Undo on its end (the notice waits for it), and the row records it.");
    await page.waitForTimeout(400);
    await page.locator("[data-toast] button", { hasText: "Undo" }).click();
    await page.locator("[data-check-row='idle']").waitFor({ timeout: 90000 });
    await shot("a13-undone", "Undo from the toast: every game is back as it was, and nobody was told.");
    // Again, to show a checked episode that matches; put back at the end through History's own Undo.
    await page.locator("[data-check-open]").click();
    await page.locator("[data-check-state='found']").waitFor({ timeout: 90000 });
    await page.locator("[data-check-correct]").click();
    // A double tap: the toast's Undo rises where Correct was, and takes no tap in its first half second.
    await page.locator("[data-toast] button", { hasText: "Undo" }).click({ timeout: 20000, noWaitAfter: true });
    await page.locator("[data-check-row='corrected']").waitFor({ timeout: 90000 });
    await page.waitForTimeout(1500);
    check((await page.locator("[data-check-row]").getAttribute("data-check-row")) === "corrected", "a tap on Undo in the toast's first half second does nothing (a double tap on Correct doesn't undo it)");
    await page.waitForTimeout(15000);
    await page.locator("[data-check-open]").click();
    await page.locator("[data-check-state='nothing']").waitFor({ timeout: 90000 });
    await shot("a14-nothing", "Checked again after the correction: it says so and stops. No yellow on the screen.");
    await page.keyboard.press("Escape");
    // Players were told by now (the notice's wait is over): the row's Undo asks first.
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.locator("[data-check-undo]").waitFor({ timeout: 60000 });
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.locator("[data-check-undo]").click();
    await page.locator("[data-check-take-back]").waitFor();
    await shot("a27-take-back", "Undo after players were told asks first, and says they'll hear again: their points are about to move back, so it isn't done silently.");
    await page.locator("[data-check-take-back]").click();
    await page.locator("[data-check-row='idle']").waitFor({ timeout: 90000 });
    check(true, "the row's Undo, once players were told, asks first and then puts every game back");
  }

  // An answer carried home: ChatGPT's link lands on the episode with its run, and the sheet opens on the check with it.
  if (opt("home")) {
    await page.goto(`${new URL(page.url()).origin}/desk/season/${season}/e/${episode}?ask=${opt("home")}`, { waitUntil: "domcontentloaded" });
    await page.locator("[data-check-ai='asked']").waitFor({ timeout: 90000 });
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.locator("[data-check-ai]").scrollIntoViewIfNeeded();
    await shot("a26-ai-home", "Tapping ChatGPT's link comes straight back here: the sheet opens with its answer in the check (for this episode it had nothing to add).");
    await page.keyboard.press("Escape");
    await page.goto(`${new URL(page.url()).origin}/desk/season/${season}/e/${episode}`, { waitUntil: "domcontentloaded" });
    await page.locator("[data-check-open]").waitFor();
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  }

  // Two states real data can't reach today, on a changed copy of the real answer.
  const stub = async (change) =>
    page.route(CHECK, async (route) => {
      if (route.request().method() !== "GET") return route.continue();
      const res = await route.fetch();
      const body = await res.json();
      await route.fulfill({ response: res, json: change(body) });
    });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator("[data-check-open]").waitFor();
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await stub((b) => ({ ...b, state: "not-yet", sources: b.sources.map((s) => ({ ...s, has: false, through: 11 })), people: b.people.map((p) => ({ ...p, moments: p.moments.filter((m) => m.inGames).map((m) => ({ ...m, yes: [], no: [], mark: "unchecked", pick: false })) })) }));
  await page.locator("[data-check-open]").click();
  await page.locator("[data-check-state='not-yet']").waitFor({ timeout: 90000 });
  await shot("a15-not-yet", "(Shown on a changed copy of the real answer.) The sources don't have the episode yet: it says so, and by hand still works.");
  await page.keyboard.press("Escape");
  await page.unroute(CHECK);
  // One source alone, and final results not out yet.
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator("[data-check-open]").waitFor();
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await stub((b) => {
    let done = 0;
    const people = b.people.map((p) => ({
      ...p,
      moments: p.moments.map((m) => (m.mark !== "missed" ? m : done++ === 0 ? { ...m, yes: m.yes.slice(0, 1) } : done === 2 ? { ...m, yes: m.yes.slice(0, 2), no: m.yes.slice(2), mark: "split", pick: false } : m)),
    }));
    return { ...b, people, finalPassed: false, counts: { ...b.counts, missed: b.counts.missed - 1 } };
  });
  await page.locator("[data-check-open]").click();
  await page.locator("[data-check-state='found']").waitFor({ timeout: 90000 });
  await page.locator("[data-check-alone]").scrollIntoViewIfNeeded();
  check((await page.locator("[data-check-alone] [role='checkbox'][aria-checked='false']").count()) === 1 && /1 source/.test(await page.locator("[data-check-state]").innerText()) && (await page.locator("[data-tell]").count()) === 0, "one source alone is ticked and says so; sources that disagree are left alone; before final results there's no Tell players switch");
  await shot("a20-left-alone", "(Shown on a changed copy of the real answer.) A missed moment only one source reports is ticked and says \"1 source\". Where sources disagree it's left alone, unticked. And before final results are out there's nobody to tell.");
  await page.keyboard.press("Escape");
  await page.unroute(CHECK);
  await page.route(CHECK, (route) => (route.request().method() === "GET" ? route.fulfill({ status: 502, json: { error: "down" } }) : route.continue()));
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator("[data-check-open]").waitFor();
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await page.locator("[data-check-open]").click();
  await page.locator("[data-check-state='problem']").waitFor({ timeout: 90000 });
  await shot("a16-couldnt", "(The read made to fail.) Couldn't check: nothing was changed, Try again.");
  await page.keyboard.press("Escape");
  await page.unroute(CHECK);

  // A show with no sources of its own: the by-hand way is the whole sheet.
  if (opt("plain")) {
    const [s, n] = opt("plain").split(":");
    await page.goto(`${new URL(page.url()).origin}/desk/season/${s}/e/${n}`, { waitUntil: "domcontentloaded" });
    await page.locator("[data-check-row]").waitFor({ timeout: 60000 });
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.locator("[data-check-row]").scrollIntoViewIfNeeded();
    await shot("a17-plain-row", "A show with no sources of its own: the same row, for the AI's look and the by-hand way.");
    await page.locator("[data-check-open]").click();
    await page.locator("[data-check-state='none']").waitFor({ timeout: 90000 });
    await shot("a18-plain-sheet", "Its sheet: nothing to check against, so the AI can be asked to check the whole episode, or a result changed by hand.");
    await page.locator("[data-check-yourself]").click();
    await page.locator("[data-check-state='who']").waitFor();
    await shot("a18b-plain-who", "Who?: faces with names. A face opens that person's switches.");
    await page.locator("[data-sheet-back]").click();
    if ((args.includes("--ai") || args.includes("--ai=stub")) && (await page.locator("[data-check-ask-ai]").count())) {
      // --ai=stub: the bot isn't asked. Its answer is the real check with a few results added as the AI's alone (a changed
      // copy, said in the story), held back two seconds so the asking frame can be taken.
      if (args.includes("--ai=stub"))
        await page.route(/\/check\?ai=1/, async (route) => {
          const second = /ask=/.test(route.request().url());
          const res = await route.fetch({ url: route.request().url().replace(/\?.*$/, "") });
          const b = await res.json();
          const looks = second ? ["ai:STUB1", "ai:STUB2"] : ["ai:STUB1"];
          let k = 0;
          // The second look agrees with the first on two results of every three.
          const extra = (p, ev) => {
            const both = second && k++ % 3 !== 2;
            return { key: `event|${p.name.toLowerCase()}|${ev.id}`, kind: "event", name: p.name, eventType: ev.id, label: ev.label, method: null, units: null, juryVotes: null, postMerge: false, factId: null, inGames: false, locked: false, yes: both ? looks : looks.slice(0, 1), no: [], mark: "missed", pick: both, soft: true, theirUnits: null, theirMethod: null };
          };
          const people = b.people.map((p, i) => (i < 3 ? { ...p, moments: [...p.moments, ...b.events.filter((ev) => !p.moments.some((m) => m.eventType === ev.id)).slice(i, i + 2).map((ev) => extra(p, ev))] } : p));
          await new Promise((r) => setTimeout(r, 2000));
          await route.fulfill({ response: res, json: { ...b, state: "ready", people, sources: [...b.sources, ...looks.map((id) => ({ id, name: "AI", has: true, through: null, failed: false, ai: true }))], ai: { can: true, state: "asked", asked: b.uncovered, looks: looks.map((id) => id.slice(3)) } } });
        });
      await page.locator("[data-check-ask-ai]").click();
      await page.locator("[data-check-ai='asking']").waitFor();
      await shot("a21-ai-asking", "Ask the AI: our bot reads the web (about two minutes here). The sheet stays as it is meanwhile.");
      // A slow bot isn't the sheet's failure: said, and the story goes on.
      await page.locator("[data-check-ai='asked'], [data-check-ai='down'], [data-check-ai='unread']").waitFor({ timeout: 420000 }).catch(() => console.log("INFO  the bot hadn't answered in 7 minutes"));
      const how = await page.locator("[data-check-ai]").getAttribute("data-check-ai");
      console.log(`INFO  the AI's look came back: ${how}; rows marked as the AI's: ${await page.locator("[data-check-ai-rows] [role='checkbox']").count()}`);
      await page.locator("[data-check-state]").evaluate((el) => el.parentElement.scrollTo(0, 0));
      await shot("a22-ai-landed", "The AI was asked twice. What both looks report is ticked; what only one reports is listed, unticked.");
      if (await page.locator("[data-check-ai-rows]").count()) {
        const rows = page.locator("[data-check-ai-rows] [role='checkbox']");
        const on = await page.locator("[data-check-ai-rows] [aria-checked='true']").count();
        const text = await page.locator("[data-check-ai-rows]").innerText();
        check(args.includes("--ai=stub") ? on > 0 && on < (await rows.count()) && /Both AI looks/.test(text) && /1 of 2 AI looks/.test(text) : true, "what both AI looks report is ticked, what one reports isn't, and each row says which", `${on} of ${await rows.count()}`);
        if (on === (await rows.count())) await page.locator("[data-check-ai-all]").click();
        await page.locator("[data-check-ai-all]").click();
        check((await page.locator("[data-check-ai-rows] [aria-checked='true']").count()) === (await rows.count()) && (await page.locator("[data-check-correct]").isEnabled()), "Tick all takes them all, and the button lights");
        await shot("a23-ai-rows", "Tick all takes every one (Untick all puts them back); a row's own tap takes or leaves one.");
      }
    }
    await page.keyboard.press("Escape");
  }

  // Names hidden: a desk admin who hasn't seen the episode.
  if (newcomer) {
    const other = await open({ user: newcomer, pass, width, height: 844, motion: "reduce" });
    try {
      await other.page.goto(`${new URL(page.url()).origin}/desk/season/${season}/e/${episode}`, { waitUntil: "domcontentloaded" });
      await other.page.locator("[data-check-open]").waitFor({ timeout: 60000 });
      await other.page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
      await other.page.locator("[data-check-open]").click();
      await other.page.locator("[data-check-hidden]").waitFor({ timeout: 90000 });
      const text = await other.page.locator("[data-check-state]").innerText();
      check(!/Eric|Mike|Jelly|Sharonda|Devin|Thien/.test(text), "names hidden: no name and no moment in the sheet");
      await shot("a19-hidden", "A desk admin who hasn't seen the episode: counts only, wearing the same marks. What two sources agree on can be corrected blind; Show names is one tap.", { on: other.page });
    } finally {
      await other.close();
    }
  }
}

module.exports = { run };
