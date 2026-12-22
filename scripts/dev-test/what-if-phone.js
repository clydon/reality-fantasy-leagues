/* eslint-disable @typescript-eslint/no-require-imports */
// Dev-only: what a what-if would cost on the phone (docs/PLAN-play.md, "Where it runs"): the engine and its runner bundled for a browser,
// weighed, and a season's game played in headless Chromium at full speed and with the processor slowed.
//
//   ESBUILD=<a folder with node_modules/esbuild> node --env-file=.env.local scripts/dev-test/what-if-phone.js [--season=survivor]
//        [--games=guillotine,market,pool,bestball] [--slow=1,4,6] [--runs=2]
//
// esbuild isn't one of the app's packages: install it anywhere outside the repo and point ESBUILD at it. Needs a world up
// (hub-round-world.js) for the season; writes only .ui-atlas/play/phone (ignored). The bench's own bookkeeping that a phone wouldn't
// carry (hashing its source files) is left out of the bundle; everything that plays the game is in it.
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const ROOT = path.join(__dirname, "..", "..");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const OUT = path.join(ROOT, ".ui-atlas", "play", "phone");
const esbuild = require(path.join(process.env.ESBUILD || ".", "node_modules", "esbuild"));
process.env.GYS_CLOCK_FILE = path.join(".ui-atlas", "ti", "clock.json");

/** The bench loads the app's TypeScript with jiti and its files by path.join: as plain requires, a bundler can follow them. */
const plain = {
  name: "plain-requires",
  setup(b) {
    b.onLoad({ filter: /tools[\\/]gameplay-bench[\\/].*\.cjs$/ }, (a) => {
      let s = fs.readFileSync(a.path, "utf8");
      const rel = (p) => JSON.stringify(path.relative(path.dirname(a.path), path.join(ROOT, p)).split(path.sep).join("/").replace(/^(?!\.)/, "./"));
      s = s.replace(/^const jiti = .*$/gm, "").replace(/\bjiti\('/g, "require('").replace(/require\(path\.join\(root, '([^']+)'\)\)/g, (_, p) => `require(${rel(p)})`);
      if (/json\.cjs$/.test(a.path)) s = s.replace(/^function versions\(\) \{/m, "function versions() { return { document: 2, engine: 'phone', adapters: 'phone' };");
      return { contents: s, loader: "js", resolveDir: path.dirname(a.path) };
    });
    b.onResolve({ filter: /^@\// }, (a) => {
      const base = path.join(ROOT, "src", a.path.slice(2));
      const hit = [base, `${base}.ts`, `${base}.tsx`, `${base}.js`, path.join(base, "index.js"), path.join(base, "index.ts")].find((f) => fs.existsSync(f) && fs.statSync(f).isFile());
      return hit ? { path: hit } : undefined;
    });
    // A phone's stand-ins: SHA-256 as the browser can do it at once, and no files.
    b.onResolve({ filter: /^(node:)?(crypto|fs|path|module|url|os|child_process|jiti)$/ }, (a) => ({ path: a.path.replace("node:", ""), namespace: "phone" }));
    b.onLoad({ filter: /.*/, namespace: "phone" }, (a) => ({ contents: a.path === "crypto" ? SHA : a.path === "jiti" ? "module.exports=()=>()=>({})" : a.path === "path" ? "module.exports={join:(...x)=>x.join('/'),resolve:(...x)=>x.join('/'),dirname:x=>x,sep:'/',relative:(a,b)=>b}" : "module.exports={existsSync:()=>false,readFileSync:()=>'',createRequire:()=>()=>({}),fileURLToPath:x=>x}", loader: "js" }));
  },
};
const SHA = `const K=new Uint32Array(64);{let n=0,p=2;const f=x=>(x-Math.floor(x))*4294967296|0;while(n<64){let q=true;for(let i=2;i*i<=p;i++)if(p%i===0){q=false;break}if(q)K[n++]=f(Math.cbrt(p));p++}}
const enc=new TextEncoder();function sha(s){const m=enc.encode(s),l=m.length,N=((l+9+63)>>6)<<6,b=new Uint8Array(N);b.set(m);b[l]=128;const v=new DataView(b.buffer);v.setUint32(N-4,l<<3);v.setUint32(N-8,l/536870912|0);const H=new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]),w=new Uint32Array(64);
for(let o=0;o<N;o+=64){for(let i=0;i<16;i++)w[i]=v.getUint32(o+i*4);for(let i=16;i<64;i++){const x=w[i-15],y=w[i-2];w[i]=w[i-16]+((x>>>7|x<<25)^(x>>>18|x<<14)^x>>>3)+w[i-7]+((y>>>17|y<<15)^(y>>>19|y<<13)^y>>>10)|0}let[a,c,d,e,f,g,h,j]=H;for(let i=0;i<64;i++){const t=j+((f>>>6|f<<26)^(f>>>11|f<<21)^(f>>>25|f<<7))+(f&g^~f&h)+K[i]+w[i]|0,u=((a>>>2|a<<30)^(a>>>13|a<<19)^(a>>>22|a<<10))+(a&c^a&d^c&d)|0;j=h;h=g;g=f;f=e+t|0;e=d;d=c;c=a;a=t+u|0}H[0]+=a;H[1]+=c;H[2]+=d;H[3]+=e;H[4]+=f;H[5]+=g;H[6]+=h;H[7]+=j}return[...H].map(x=>x.toString(16).padStart(8,'0')).join('')}
module.exports={createHash:()=>{let s='';const h={update(x){s+=x;return h},digest(){return sha(s)}};return h},randomUUID:()=>globalThis.crypto.randomUUID()};`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const seasonFile = path.join(OUT, `${arg("season", "survivor")}.json`);
  if (!fs.existsSync(seasonFile)) throw new Error(`No season: run what-if.js --seasons=${arg("season", "survivor")} --dump first`);
  const entry = path.join(OUT, "entry.js");
  fs.writeFileSync(entry, `const W=require(${JSON.stringify(path.join(ROOT, "tools/gameplay-bench/preview/what-if.cjs"))});globalThis.playWhatIf=(s,o)=>W.play(s,o);`);
  const r = await esbuild.build({ entryPoints: [entry], bundle: true, minify: true, format: "iife", platform: "browser", target: "es2022", outfile: path.join(OUT, "what-if.js"), plugins: [plain], define: { "process.env.NODE_ENV": '"production"', "process.env": "{}", __dirname: '"/"', __filename: '"/x"', global: "globalThis" }, metafile: true, logLevel: "error", loader: { ".ts": "ts" } });
  const code = fs.readFileSync(path.join(OUT, "what-if.js"));
  const big = Object.entries(Object.values(r.metafile.outputs)[0].inputs).sort((a, b) => b[1].bytesInOutput - a[1].bytesInOutput).slice(0, 12);
  console.log(`bundle: ${(code.length / 1e6).toFixed(2)} MB, ${(zlib.gzipSync(code).length / 1e3).toFixed(0)} KB gzip, ${(zlib.brotliCompressSync(code).length / 1e3).toFixed(0)} KB brotli`);
  for (const [f, x] of big) console.log(`   ${(x.bytesInOutput / 1e3).toFixed(0).padStart(5)} KB  ${f}`);
  const season = fs.readFileSync(seasonFile, "utf8");
  console.log(`season: ${(season.length / 1e3).toFixed(0)} KB, ${(zlib.gzipSync(season).length / 1e3).toFixed(0)} KB gzip`);
  const browser = await require("./browser").launch();
  try {
    const page = await browser.newPage();
    page.on("pageerror", (e) => console.log("page error:", String(e).slice(0, 300)));
    const cdp = await page.context().newCDPSession(page);
    for (const slow of arg("slow", "1,4,6").split(",").map(Number)) {
      await page.goto("about:blank");
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: slow });
      const load = await page.evaluate((src) => { const t = performance.now(); (0, eval)(src); return performance.now() - t; }, code.toString());
      const row = [];
      for (const g of arg("games", "guillotine,market,pool,bestball").split(",")) {
        const ms = [];
        let why = null;
        for (let i = 0; i < Number(arg("runs", 2)); i++) {
          const x = await page.evaluate(([s, base]) => { const season = JSON.parse(s), t = performance.now(); const r = globalThis.playWhatIf(season, { base, people: [{ id: "a", name: "A" }, { id: "b", name: "B" }, { id: "c", name: "C" }] }); return { ms: performance.now() - t, ok: r.ok, why: r.why }; }, [season, g]);
          ms.push(x.ms);
          why = x.ok ? null : x.why;
        }
        row.push(`${g} ${why ? `no (${why})` : `${(Math.min(...ms) / 1000).toFixed(1)} s`}`);
      }
      console.log(`slowed ${slow}x: loads in ${(load / 1000).toFixed(1)} s; ${row.join(", ")}`);
    }
  } finally {
    await browser.close();
  }
})().catch((e) => (console.error(e), process.exit(1)));
