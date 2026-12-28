// Dev-only: what drawing teams costs a page, one version of the app beside another: a week's worth of rows (a mark, a half's logo and two on a game's chip, thirty-two teams of each) drawn by React in a real browser from each
// version's own source, thrown away and drawn again. Says the page's HTML in KB, how many things are on it, the milliseconds from asking React to it being laid out and painted (the middle of twenty), and what the parts
// weigh in a bundle, squeezed as it's sent.
//
//   node scripts/dev-test/team-look-cost.js [--before=<a folder with another commit's src, inside this checkout: .ui-atlas/before-559>] [--slow=4: how many times slower than this PC]
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const { open } = require("./browser");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const HERE = path.join(__dirname, "..", "..");
const NFL = Object.entries(require("../play/teams.json")).map(([name, [abbr, color]], i) => ({ id: String(i), name, abbr, color }));
const nothing = { name: "nothing", setup: (b) => { b.onResolve({ filter: /ui\/team-pictures$/ }, () => ({ path: "p", namespace: "none" })); b.onResolve({ filter: /\/scores$|^lucide-react$/ }, () => ({ path: "s", namespace: "none" })); b.onLoad({ filter: /.*/, namespace: "none" }, () => ({ contents: "const n = () => null; module.exports = new Proxy({ __esModule: true, useTeamPicture: n, useGameScore: () => ({}), clockOf: n }, { get: (o, k) => o[k] ?? n });", loader: "js" })); } };

async function bundle(root) {
  const build = (contents, extra = {}) => require("esbuild").build({ stdin: { contents, loader: "tsx", resolveDir: HERE }, bundle: true, write: false, minify: true, format: "iife", jsx: "automatic", alias: { "@": path.join(root, "src") }, define: { "process.env.NODE_ENV": '"production"' }, plugins: [nothing], nodePaths: [path.join(HERE, "node_modules")], logLevel: "error", ...extra }).then((r) => r.outputFiles[0].contents);
  const parts = `import { TeamMark } from "@/new/sports/parts"; import { HalfLogo } from "@/new/sports/team-half";`;
  const page = await build(`${parts} import { createRoot } from "react-dom/client"; import { flushSync } from "react-dom";
    const T = ${JSON.stringify(NFL)}; const M = ({ t, size }) => <TeamMark abbr={t.abbr} color={t.color} size={size} team={"team:football/nfl:" + t.id} />;
    const Week = () => <div>{T.map((t, i) => { const u = T[(i + 7) % 32]; return <div key={t.id} style={{ position: "relative", height: 60, display: "flex" }}><M t={t} size="sm" /><M t={u} size="sm" /><M t={t} size="xs" /><span style={{ position: "relative", width: 90 }}><HalfLogo league="football/nfl" id={t.id} abbr={t.abbr} color={t.color} edge="left" size={212} /></span><b>{t.name}</b></div>; })}</div>;
    const at = document.getElementById("root"); let r = null;
    window.draw = () => new Promise((ok) => { r?.unmount(); r = createRoot(at); const t0 = performance.now(); flushSync(() => r.render(<Week />)); at.offsetHeight; requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = () => ok(performance.now() - t0); c.port2.postMessage(0); }); });`);
  const weigh = async (more) => zlib.brotliCompressSync(Buffer.from(await build(more, { external: ["react", "react/jsx-runtime", "react-dom"], format: "esm" }))).length / 1024;
  return { page: Buffer.from(page).toString(), parts: await weigh(`${parts} export { TeamMark, HalfLogo };`) };
}

(async () => {
  const roots = [["before", path.resolve(arg("before", path.join(HERE, ".ui-atlas", "before-559")))], ["now", HERE]].filter(([, r]) => fs.existsSync(path.join(r, "src")));
  const { page: p, close } = await open({ width: 412, height: 760 });
  try {
    const cdp = await p.context().newCDPSession(p);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: Number(arg("slow", "1")) });
    for (const [name, root] of roots) {
      const b = await bundle(root);
      await p.setContent('<!doctype html><style>*{box-sizing:border-box}</style><div id="root"></div>');
      await p.addScriptTag({ content: b.page });
      const all = [];
      for (let i = 0; i < 24; i++) all.push(await p.evaluate(() => window.draw()));
      const s = all.slice(4).sort((x, y) => x - y);
      const d = await p.evaluate(() => ({ kb: document.getElementById("root").innerHTML.length / 1024, n: document.querySelectorAll("#root *").length }));
      console.log(`${name}: first ${all[0].toFixed(1)} ms, then ${s[10].toFixed(1)} ms; ${d.kb.toFixed(1)} KB of page, ${d.n} things; the parts ${b.parts.toFixed(1)} KB as they're sent`);
    }
  } finally {
    await close();
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
