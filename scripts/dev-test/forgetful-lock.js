// Dev-only: a reminder on a phone's lock screen, for a story (docs/PLAN-games-due.md part 3): a plain phone of no make, the time and the words the
// job would push. The words are given, or a walk's own (forgetful-walk.js words.json).
//   node scripts/dev-test/forgetful-lock.js <out.png> "<title>" "<body>" [--time=7:10] [--day="Wednesday, December 23"]
const { launch } = require("./browser");
const [out, title, body] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;");

async function lock(file, t, b, { time = "7:10", day = "Wednesday, December 23" } = {}) {
  const browser = await launch();
  try {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>
      body{margin:0;height:844px;background:linear-gradient(170deg,#1c2538 0%,#0b0e15 62%);color:#fff;font-family:"Segoe UI",system-ui,sans-serif}
      .t{padding-top:96px;text-align:center;font-size:86px;font-weight:300;letter-spacing:-.02em;line-height:1}
      .d{text-align:center;font-size:18px;opacity:.85;margin-top:8px}
      .n{margin:56px 12px 0;background:rgba(243,246,251,.94);color:#121018;border-radius:20px;padding:13px 14px;display:grid;grid-template-columns:38px 1fr;gap:0 11px}
      .i{width:38px;height:38px;border-radius:9px;background:#0b0e15;color:#fff;font:800 italic 15px/38px "Segoe UI";text-align:center;grid-row:span 3}
      .a{font-size:12.5px;color:#4b4f5c;display:flex;justify-content:space-between}
      .h{font-size:16px;font-weight:700;line-height:1.3;margin-top:1px}
      .b{font-size:15px;line-height:1.35;color:#2b2e38;margin-top:1px}
    </style><div class="t">${esc(time)}</div><div class="d">${esc(day)}</div>
    <div class="n"><div class="i">GYS</div><div class="a"><span>Game Your Show</span><span>now</span></div><div class="h">${esc(t)}</div><div class="b">${esc(b)}</div></div>`);
    await page.screenshot({ path: file });
  } finally {
    await browser.close();
  }
}
module.exports = { lock };
if (require.main === module)
  lock(out, title, body, { time: arg("time", "7:10"), day: arg("day", "Wednesday, December 23") }).catch((e) => {
    console.error(e);
    process.exit(1);
  });
