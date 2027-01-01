// A ceremony's own page played back edit by edit, as it was on the night: what the app would have said of each award, and when. The one rehearsal there is before a real night, wrong winners included.
// It reads the public history of one page, a few requests three seconds apart, and keeps it outside the repo, so it's asked for once.
//
//   node scripts/dev-test/award-replay.js --page=83rd_Golden_Globe_Awards --from=2026-01-12T00:30:00Z --to=2026-01-12T05:00:00Z [--every=60] [--keep=~/.gys/awards/replay]
//
// It reads the page as the app will: once every `every` seconds, whatever edit's up then. The list of nominees is the one from `from`. What's right is what the page says at the end.
/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { readPage } = require('../../src/lib/game/awards/page.js');
const { merge, askable, problems } = require('../../src/lib/game/awards/lists.js');
const { onPage, heard, decide } = require('../../src/lib/game/awards/winners.js');

const args = Object.fromEntries(process.argv.slice(2).map((a) => (([, k, v]) => [k, v ?? true])(/^--([^=]+)(?:=([\s\S]*))?$/.exec(a) || [])));
const keep = path.resolve(String(args.keep || '~/.gys/awards/replay').replace(/^~/, os.homedir()));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const at = (t) => new Date(t).toISOString().slice(11, 19);

async function edits() {
  const file = path.join(keep, `${args.page}.json`);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const out = [];
  let more = {};
  for (let n = 0; n < 40; n++) {
    const q = new URLSearchParams({ action: 'query', prop: 'revisions', titles: args.page, rvprop: 'timestamp|content', rvslots: 'main', rvlimit: '25', rvdir: 'newer', rvstart: args.from, rvend: args.to, format: 'json', formatversion: '2', ...more });
    const r = await fetch(`https://en.wikipedia.org/w/api.php?${q}`, { headers: { 'User-Agent': 'generic-reader/1.0' } });
    const j = await r.json();
    for (const v of (j.query && j.query.pages[0].revisions) || []) out.push({ at: Date.parse(v.timestamp), text: v.slots.main.content || '' });
    if (!j.continue) break;
    more = j.continue;
    await wait(3000);
  }
  fs.mkdirSync(keep, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(out));
  return out;
}

(async () => {
  const all = await edits();
  const first = readPage(all[0].text);
  const held = merge([], first.awards, { source: 'page' }).list;
  const last = onPage(held, readPage(all[all.length - 1].text)).winners;
  console.log(`${all.length} edits, ${at(all[0].at)} to ${at(all[all.length - 1].at)}. ${held.length} awards (${askable(held).length} to ask about), ${held.reduce((n, a) => n + a.nominees.length, 0)} nominees, ${problems(held).length} problems.`);
  const voices = {};
  const told = {};
  const log = [];
  let unread = 0;
  let reads = 0;
  const step = (Number(args.every) || 60) * 1000;
  for (let t = all[0].at; t <= all[all.length - 1].at + 2 * step; t += step) {
    const now = all.filter((e) => e.at <= t).pop();
    const got = onPage(held, readPage(now.text));
    reads++;
    if (!got) {
      unread++;
      continue;
    }
    for (const [k, keys] of Object.entries(got.winners)) voices[k] = heard(voices[k] || [], { source: 'page', keys, at: t });
    for (const a of held) {
      const d = decide(voices[a.key] || []);
      const s = d && d.winners.join('+');
      if (s && told[a.key] !== s) {
        log.push({ t, award: a.name, key: a.key, s, right: s === (last[a.key] || []).join('+') });
        told[a.key] = s;
      }
    }
  }
  const wrong = log.filter((l) => !l.right);
  for (const l of log) console.log(`${at(l.t)} ${l.right ? '     ' : 'WRONG'} ${l.award}: ${l.s}`);
  console.log(`${reads} reads, ${unread} of them unreadable and passed over. ${Object.keys(last).length} winners at the end, ${held.filter((a) => told[a.key] && told[a.key] === (last[a.key] || []).join('+')).length} the same as ours.`);
  for (const w of wrong) {
    const put = log.find((l) => l.key === w.key && l.t > w.t);
    console.log(`Wrong for ${put ? Math.round((put.t - w.t) / 60000) : '?'} minutes: ${w.award}`);
  }
})();
