// Dev-only: the app's own pages from this checkout's source, with no build and no `next dev`: a page drawn in seconds, in a folder whose node_modules is a
// link to another's (where Next mustn't run), on a machine too short of memory for either. The browser's side is bundled once by esbuild, on the React the
// app runs on; every /api it asks is this checkout's own route, run in this process (in-process.js), on a local database.
//
//   node scripts/dev-test/page-here.js --db=rfl_score_walk --port=3158 [--clock=<fake-clock's file>] [--espn=<espn-kept's folder>]
//        [--root=<another checkout, for what it was before; or a folder with a commit's src and db alone: git archive <commit> src db | tar -x>]
//        [--kept]   with what a phone keeps between visits (new/kept-reads.tsx), as the signed-in layout has it
//        [--installed]   with what the app has on a phone's home screen: the script that takes a launch back to where you were (lib/resume-page.ts), what
//                   remembers it, and the phone's Back (new/app/phone-back.tsx). A page is installed where navigator.standalone is set before it loads
//   then http://127.0.0.1:3158/league/football/nfl/games, signed in as anywhere (browser.js, BASE=http://127.0.0.1:3158)
//
// Also a module, for a check that opens and closes it itself: `const s = await require("./page-here").serve({ port, db }); ... await s.close()` (start node
// with fake-clock.cjs and espn-kept.cjs preloaded there; run as a program it preloads them itself).
//
// Which pages: ROUTES below, a line each: Home, Games, the couch's Chat, Settings, a show's tabs and its pages, a game's own, the league's tabs, a matchup, the desk; and OUTSIDE,
// the ones anybody can open: signing in, first run, an invite (a game's own too, ?game=), a friend's four letters, About, Terms; an account made there walks into the app. Any other address says which it was, so a tap that leaves can be checked by where it went, and Back from it works as the browser has it. What it isn't: the server's own first paint, the service worker, the phone's kept
// reads (kept-reads.tsx), the edge. Those are looked at on a package (scripts/server/build.sh).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const http = require("http");
const path = require("path");

const args = process.argv.slice(2);
const arg = (k, d = "") => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
/** Whose source: this checkout's, or another one's on this machine (`--root=`), for a before beside an after. What it's built with is always from here. */
const HERE = path.join(__dirname, "..", "..");
const ROOT = arg("root") ? path.resolve(arg("root")) : HERE;
if (ROOT !== HERE) process.env.IN_PROCESS_ROOT = ROOT;

/** Next's own modules, as a page in the browser meets them: the address is the browser's, and pushState with nothing of Next's in it is heard, as Next hears
 *  it (the router takes a state with __NA for its own, so a replaceState(window.history.state) changes the address and tells nobody). */
const NEXT = {
  "next/navigation": `
    import { useSyncExternalStore, useMemo } from "react";
    const heard = new Set();
    let at = location.pathname + location.search;
    const tell = () => { const now = location.pathname + location.search; if (now !== at) { at = now; heard.forEach((f) => f()); } };
    const [push, replace] = [history.pushState.bind(history), history.replaceState.bind(history)];
    if (!history.state?.__NA) replace({ ...history.state, __NA: true }, "", location.href);
    history.pushState = (s, t, u) => { if (s?.__NA) return push(s, t, u); push({ ...s, __NA: true }, t, u); tell(); };
    history.replaceState = (s, t, u) => { if (s?.__NA) return replace(s, t, u); replace({ ...s, __NA: true }, t, u); tell(); };
    export const hearBack = () => (addEventListener("popstate", tell), () => removeEventListener("popstate", tell));
    const go = (how) => (href, o) => { const u = new URL(href, location.href); if (u.origin !== location.origin) return location.assign(u); how({ __NA: true }, "", u); const was = at.split("?")[0]; tell(); if (o?.scroll !== false && was !== u.pathname) requestAnimationFrame(() => scrollTo(0, 0)); };
    const router = { push: go(push), replace: go(replace), back: () => history.back(), forward: () => history.forward(), refresh: () => {}, prefetch: () => {} };
    const use = (pick) => useSyncExternalStore((f) => (heard.add(f), () => heard.delete(f)), pick, pick);
    export const useRouter = () => router;
    export const usePathname = () => use(() => at.split("?")[0]);
    export const useSearchParams = () => { const q = use(() => at.split("?")[1] ?? ""); return useMemo(() => new URLSearchParams(q), [q]); };
    // The address's own parts, as the app's folders name them. (With none, a reveal opened by a tap was on no show, and closed as it opened.)
    const PARTS = [/^\\/show\\/(?<seasonId>[^/]+)(?:\\/game\\/(?<leagueId>[^/]+))?/, /^\\/league\\/(?<sport>[^/]+)(?:\\/(?<code>[^/]+)(?:\\/game\\/(?<event>[^/]+)|\\/team\\/(?<team>[^/]+))?)?/];
    export const useParams = () => { const p = usePathname(); return useMemo(() => Object.fromEntries(Object.entries(PARTS.map((r) => r.exec(p)).find(Boolean)?.groups ?? {}).filter(([, v]) => v !== undefined)), [p]); };
    export const useSelectedLayoutSegment = () => null;
    export const redirect = (href) => router.replace(href);
    export const notFound = () => { throw new Error("not found"); };`,
  "next/link": `
    import { useRouter } from "next/navigation";
    export default function Link({ href, replace, prefetch, scroll, onClick, ...p }) {
      const r = useRouter();
      return <a href={href} {...p} onClick={(e) => { onClick?.(e); if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || p.target) return; e.preventDefault(); r[replace ? "replace" : "push"](href, { scroll }); }} />;
    }`,
  "next/dynamic": `
    import { lazy, Suspense } from "react";
    export default function dynamic(load, o) { const C = lazy(async () => { const m = await load(); return { default: m.default ?? m }; }); const L = o?.loading; return (p) => <Suspense fallback={L ? <L /> : null}><C {...p} /></Suspense>; }`,
  "next/image": `export default ({ src, fill, priority, unoptimized, quality, ...p }) => <img src={typeof src === "string" ? src : src?.src} {...p} />;`,
};

/** Where the live view's opened from: its own small module since release 5.13, the view itself before. */
const LIVE = /function SportLivePage/.test(fs.readFileSync(path.join(ROOT, "src/new/sports/live-open.tsx"), "utf8")) ? "live-open" : "live-view";
/** What keeps a tap till it's sent (since 5.20): the app's layout mounts it, and without it nothing's said or answered in a watch along. */
const OUTBOX = fs.existsSync(path.join(ROOT, "src/new/outbox.ts"));
/** What the installed app's layouts mount (--installed). */
const INSTALLED = args.includes("--installed");
/** The couch's one Chat is there (docs/PLAN-talk.md slice 4). */
const ONE_CHAT = fs.existsSync(path.join(ROOT, "src/new/screens/couch-chat.tsx"));
/** A friend's four letters, at the top of the site (since a couch's watch along has had them): app/(new)/letters/[letters], which asks who they are before it's drawn. */
const LETTERS = fs.existsSync(path.join(ROOT, "src/new/welcome/letters-door.tsx"));
/** Take a sip, over a watch along. */
const SIP = fs.existsSync(path.join(ROOT, "src/new/sip/host.tsx"));
/** The nights kept from a party (docs/PLAN-guests.md), and what tells a party who's signed in on this phone. */
const PARTIES = fs.existsSync(path.join(ROOT, "src/new/party/page.tsx"));
const ENTRY = `
  ${PARTIES ? 'import { PartiesPage } from "@/new/party/page"; import { BackToIt } from "@/new/party/back"; import { PartyWord } from "@/new/party/left-word";' : ""}
  ${LETTERS ? 'import { LettersDoor, LettersShut, StraightIn } from "@/new/welcome/letters-door"; import { PassReturn } from "@/new/sports/pass-return";' : ""}
  ${OUTBOX ? 'import { OutboxHost } from "@/new/outbox";' : ""}
  ${SIP ? 'import { SipSheets } from "@/new/sip/host";' : ""}
  ${INSTALLED ? 'import { PhoneBack } from "@/new/app/phone-back"; import { RememberPage } from "@/new/last-page";' : ""}
  import { createRoot } from "react-dom/client";
  import { Suspense, useEffect, useState } from "react";
  import { hearBack, usePathname, useSearchParams } from "next/navigation";
  import { QueryProvider } from "@/new/app/query-provider";
  ${args.includes("--kept") ? 'import { KeptReads } from "@/new/kept-reads";' : "const KeptReads = ({ children }) => children;"}
  import { MotionProvider } from "@/new/ui/motion";
  import { NewShell } from "@/new/shell";
  import { SessionProvider } from "@/new/session";
  import { CouchSheets } from "@/new/couch/couch-sheets";
  import { StartGameSheets } from "@/new/couch/start-game";
  import { SportsSheets } from "@/new/sports/sheets";
  import { SportLivePage } from "@/new/sports/${LIVE}";
  import { WatchingSheets } from "@/new/watching/sheets";
  import { ShowOptionsHost } from "@/new/settings/show-options";
  import { QuestionSheets } from "@/new/show/questions";
  import { LeagueFrame, LeagueTabScreen } from "@/new/screens/league-page";
  import { MatchupScreen } from "@/new/sports/matchup/screen";
  import { GamePageScreen } from "@/new/show/game-page";
  import { HomeScreen } from "@/new/screens/home";
  import { GamesPage } from "@/new/play/games-page";
  import { YouScreen } from "@/new/settings/you";
  import { DeskScreen } from "@/new/desk/desk";
  import { SpaceFrame, TabScreen } from "@/new/screens/show-space";
  import { BackstageScreen } from "@/new/screens/show-pages";
  import { DraftScreen } from "@/new/show/draft";
  import { ScoringScreen } from "@/new/show/scoring";
  import { WaiversScreen } from "@/new/show/waivers";
  import { PlanSheets } from "@/new/couch/watch-plans";
  import { BingoSheets } from "@/new/show/bingo";
  import { CallSheets } from "@/new/show/calls";
  import { PollSheets } from "@/new/show/polls";
  import { EpisodeGifSheets } from "@/new/show/react";
  import { TriviaSheets } from "@/new/show/trivia";
  import { SignInScreen } from "@/new/welcome/sign-in";
  import { StartScreen } from "@/new/welcome/first-run";
  import { JoinScreen } from "@/new/screens/you";
  import About from "@/app/(new)/about/page";
  import Terms from "@/app/(new)/terms/page";
  ${ONE_CHAT ? 'import { CouchChat } from "@/new/screens/couch-chat";' : "const CouchChat = null;"}
  const league = (m) => decodeURIComponent(m[1] + "/" + m[2]);
  const ROUTES = [
    [/^\\/league\\/([^/]+)\\/([^/]+)\\/(schedule|games|players|chat)$/, (m) => <LeagueFrame key={league(m)} league={league(m)}><LeagueTabScreen league={league(m)} tab={m[3]} /></LeagueFrame>],
    [/^\\/league\\/([^/]+)\\/([^/]+)\\/game\\/([^/]+)$/, (m) => <MatchupScreen key={m[0]} league={league(m)} event={decodeURIComponent(m[3])} />],
    [/^\\/home$/, () => <HomeScreen />],
    ...(CouchChat ? [[/^\\/chat$/, () => <CouchChat />]] : []),
    [/^\\/show\\/([^/]+)\\/(tonight|episodes|games|cast|chat)$/, (m) => <SpaceFrame key={m[1]} seasonId={m[1]}><TabScreen seasonId={m[1]} tab={m[2]} /></SpaceFrame>],
    [/^\\/show\\/([^/]+)\\/game\\/([^/]+)$/, (m) => <GamePageScreen key={m[0]} seasonId={m[1]} leagueId={m[2]} />],
    [/^\\/home$/, () => <HomeScreen />],
    [/^\\/games$/, () => <GamesPage />],
    [/^\\/settings$/, () => <YouScreen />],
    ${PARTIES ? '[/^\\/parties$/, () => <PartiesPage />], [/^\\/parties\\/back$/, () => <BackToIt room={new URLSearchParams(location.search).get("room")} />],' : ""}
    [/^\\/desk(?:\\/([a-z-]+))?$/, (m) => <DeskScreen tab={m[1] ?? "inbox"} item={null} />],
    [/^\\/desk\\/(show|season|person|couch|game|rulebook|report|fact|castaway)\\/([^/]+)(?:\\/([a-z-]+))?$/, (m) => <DeskScreen tab={null} item={{ kind: m[1], id: m[2], sub: m[1] === "season" ? m[3] : undefined, showPage: m[1] === "show" ? m[3] : undefined, visits: m[3] === "visits" }} />],
    [/^\\/show\\/([^/]+)\\/scoring$/, (m) => <ScoringScreen seasonId={m[1]} />],
    [/^\\/show\\/([^/]+)\\/waivers$/, (m) => <WaiversScreen seasonId={m[1]} />],
    [/^\\/show\\/([^/]+)\\/(draft|blind)$/, (m) => <DraftScreen seasonId={m[1]} kind={m[2] === "draft" ? "snake" : "blind"} />],
    [/^\\/show\\/([^/]+)\\/backstage(?:\\/([a-z-]+))?$/, (m) => <BackstageScreen seasonId={m[1]} page={m[2]} />],
    [/^\\/show\\/([^/]+)\\/cast\\/.+$/, (m) => <SpaceFrame seasonId={m[1]}>{null}</SpaceFrame>],
    [/^\\/show\\/([^/]+)\\/([a-z-]+)$/, (m) => <SpaceFrame seasonId={m[1]}><TabScreen seasonId={m[1]} tab={m[2]} /></SpaceFrame>],
  ];
  const way = globalThis.__WAY;
  const OUTSIDE = [
    [/^\\/signin$/, () => <SignInScreen way={way} next={null} error={null} forgot={false} />],
    [/^\\/start\\/(\\d)$/, (m, q) => <StartScreen key={m[1]} step={Number(m[1])} way={way} asked={m[1] === "1" && q.has("asked") && !!way?.me?.approved} error={null} />],
    [/^\\/join\\/([A-Za-z0-9]+)$/, (m, q) => <Join key={m[1]} code={m[1]} q={q} />],
    [/^\\/about$/, () => <About />],
    [/^\\/terms$/, () => <Terms />],
    ${LETTERS ? "[/^\\/(?!home$|desk$|chat$|play$)([A-Za-z0-9]{4})$/, (m) => <Letters key={m[1]} letters={m[1]} />]," : ""}
  ];
  ${
    LETTERS
      ? `function Letters({ letters }) {
    const [at, setAt] = useState(null);
    useEffect(() => void fetch("/api/letters/" + letters).then((r) => r.json()).then(setAt), [letters]);
    if (!at) return null;
    const f = at.found;
    if (!f) return <LettersShut why={at} />;
    if (f.you) return <StraightIn found={f} />;
    return f.door === "open" ? <LettersDoor found={f} me={globalThis.__ME && { id: globalThis.__ME.id, name: globalThis.__ME.name }} /> : <LettersShut why={{ why: f.door }} by={f.by} />;
  }`
      : ""
  }
  /** (Whether the code's a game's own is the server's to say, before the page is drawn: app/(new)/join/[code].) */
  function Join({ code, q }) {
    const [just, setJust] = useState(null);
    useEffect(() => void fetch("/__just/" + code).then((r) => r.json()).then(setJust), [code]);
    return just === null ? null : <JoinScreen code={code} way={way} welcome={q.get("welcome") === "1"} game={q.get("game")} just={just} />;
  }
  const at1 = (list, at) => list.map(([re, draw]) => [re.exec(at), draw]).find(([m]) => m);
  function Page() {
    const at = usePathname();
    const hit = at1(ROUTES, at);
    return hit ? hit[1](hit[0]) : <p data-elsewhere={at} style={{ padding: 24 }}>{at}</p>;
  }
  /** (Somebody who's made an account since the page came is asked for as they go in, as the signed-in layout reads who it is.) */
  function App({ children }) {
    const [out, q] = [at1(OUTSIDE, usePathname()), useSearchParams()];
    const [me, setMe] = useState(globalThis.__ME);
    const ask = !out && !me;
    useEffect(() => void (ask && fetch("/__me").then((r) => r.json()).then((x) => x && setMe(x))), [ask]);
    return out ? <Suspense fallback={null}>{out[1](out[0], q)}</Suspense> : me ? children(me) : null;
  }
  /** Next's router is round the page, so it hears Back after everything in it: the sheets hear their own step back first (ui/sheet-history.ts hearSteps). */
  function Router({ children }) {
    useEffect(hearBack, []);
    return children;
  }
  // A fault says which part of the page it was in, and whether React got over it by itself.
  const fault = (how) => (e, info) => {
    const said = e instanceof Error ? e : new Error(String(e));
    said.stack = how + ": " + said.message + "\\n    at " + how + (info?.componentStack ?? "").split("\\n").slice(0, 14).join("\\n").replace(/ \\(http[^)]*\\)/g, "");
    if (/#301|Too many re-renders/.test(said.message) && globalThis.__SET) {
      const src = new XMLHttpRequest();
      src.open("GET", "/page.js", false);
      src.send();
      const lines = src.responseText.split("\\n");
      said.stack = said.stack.replace("\\n", "\\n    at set by " + globalThis.__SET.replace(/\\(?http[^ ]*?page\\.js:(\\d+):\\d+\\)?/g, (x, n) => "[" + lines[n - 1].trim().slice(0, 260) + "]") + "\\n");
    }
    how === "caught" ? console.error(said.stack) : reportError(said);
  };
  createRoot(document.getElementById("root"), { onUncaughtError: fault("the page went down"), onCaughtError: fault("caught"), onRecoverableError: fault("got over") }).render(
    <Router><QueryProvider><MotionProvider>${INSTALLED ? "<PhoneBack signedIn={!!globalThis.__ME} />" : ""}<NewShell><App>{(me) => (
      <SessionProvider me={me}><KeptReads who={me.id} hidden={me.face?.hidden ?? null}>
        ${OUTBOX ? "<OutboxHost who={me.id} />" : ""}
        ${INSTALLED ? "<Suspense fallback={null}><RememberPage /></Suspense>" : ""}
        <Suspense fallback={null}><Page /></Suspense>
        ${PARTIES ? "<PartyWord />" : ""}
        <CouchSheets /><WatchingSheets /><ShowOptionsHost /><SportsSheets />
        <Suspense fallback={null}><SportLivePage /></Suspense>
        ${LETTERS ? "<Suspense fallback={null}><PassReturn /></Suspense>" : ""}
        <StartGameSheets /><QuestionSheets /><PlanSheets /><BingoSheets /><CallSheets /><PollSheets /><EpisodeGifSheets /><TriviaSheets />${SIP ? "<SipSheets />" : ""}
      </KeptReads></SessionProvider>
    )}</App></NewShell></MotionProvider></QueryProvider></Router>
  );`;

/** The page's script and styles, from the source as it stands. */
async function build() {
  const esbuild = require("esbuild");
  /** The sheets the pages bring with them, in the order they're met. */
  const brought = new Set();
  const next = {
    name: "next",
    setup(b) {
      b.onResolve({ filter: /^next\/(navigation|link|dynamic|image)$/ }, (a) => ({ path: a.path, namespace: "next" }));
      b.onLoad({ filter: /.*/, namespace: "next" }, (a) => ({ contents: NEXT[a.path], loader: "jsx", resolveDir: ROOT }));
      // The React the app runs on is Next's own (view transitions are in it).
      const own = { react: "react", "react/jsx-runtime": "react/jsx-runtime", "react/jsx-dev-runtime": "react/jsx-dev-runtime", "react-dom": "react-dom", "react-dom/client": "react-dom/client", scheduler: "scheduler" };
      b.onResolve({ filter: /^(react|react-dom|scheduler)(\/.*)?$/ }, (a) => (own[a.path] ? { path: require.resolve(`next/dist/compiled/${own[a.path]}`, { paths: [HERE] }) } : null));
      b.onResolve({ filter: /\.css$/ }, (a) => (brought.add(a.path.startsWith("@/") ? path.join(ROOT, "src", a.path.slice(2)) : path.resolve(a.resolveDir, a.path)), { path: a.path, namespace: "nocss" }));
      b.onLoad({ filter: /.*/, namespace: "nocss" }, () => ({ contents: "" }));
    },
  };
  const js = await esbuild.build({
    stdin: { contents: ENTRY, loader: "tsx", resolveDir: ROOT }, bundle: true, write: false, format: "iife", jsx: "automatic", platform: "browser", logLevel: "error",
    alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db") }, define: { "process.env.NODE_ENV": '"production"', "process.env": "{}", global: "globalThis" }, loader: { ".js": "jsx" }, plugins: [next],
  });
  // The app's styles in one go, each sheet a page brings with it included.
  const read = (f) => fs.readFileSync(f, "utf8").replace(/^@import "(\..*\.css)";\s*$/gm, (_, f2) => read(path.join(path.dirname(f), f2)));
  const from = path.join(ROOT, "src", "app", "globals.css");
  // (Tailwind looks for the classes in use where it's run: another checkout's have to be named, or what only it has comes out unstyled.)
  const theirs = ROOT === HERE ? "" : `\n@source "${ROOT.replace(/\\/g, "/")}/src/**/*.{ts,tsx}";`;
  const css = require("postcss")([require("@tailwindcss/postcss")({ base: fs.existsSync(path.join(ROOT, "package.json")) ? ROOT : HERE })]).process(`${read(from)}\n${read(path.join(ROOT, "src", "app", "(new)", "new.css"))}\n${[...brought].map(read).join("\n")}${theirs}`, { from, to: path.join(ROOT, "page-here.css") });
  // Which line set something while its page was being drawn, kept for a fault to say: React says only that there were too many.
  const text = js.outputFiles[0].text.replace(/function enqueueRenderPhaseUpdate\(\w+, \w+\) \{/, (x) => `${x} globalThis.__SET = new Error().stack.split("\\n").slice(2, 5).map((l) => l.trim()).join(" < ");`);
  return { js: text, css: (await css).css };
}

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2" };
/** The app's font, as next/font has it: from Google the first time, kept beside the build after. */
const FONTS = `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:ital,wdth,wght@0,62..125,100..900;1,62..125,100..900&display=block">`;

/** Up, on a port of this machine: { url, app, asked, close }. `asked`: every /api answered since, as [method, address, status, ms]. */
async function serve({ port = 3158, db, /** The address people have it at, where something stands in front of it (check-nights-pages.js). */ site } = {}) {
  const url = process.env.AUTH_DATABASE_URL || (() => (require("dotenv").config({ path: path.join(HERE, ".env.local"), quiet: true }), process.env.AUTH_DATABASE_URL))();
  if (db) process.env.AUTH_DATABASE_URL = url.replace(/\/[^/?]+(\?|$)/, `/${db}$1`);
  process.env.BETTER_AUTH_URL = site ?? `http://127.0.0.1:${port}`;
  // A screen reads its parts one by one: as one call they'd be loaded over each other here (serve-routes.js has it the same).
  process.env.SCREEN_CALLS = "off";
  process.chdir(HERE);
  const [made, app] = [await build(), require("./in-process").app({ whole: true })];
  const asked = [];
  const { auth } = app.load("src/lib/auth.ts");
  const boot = INSTALLED ? `<script>${app.load("src/lib/resume-page.ts").RESUME_BOOT_SCRIPT}</script>` : "";
  const { readOwnFace } = app.load("src/lib/server/own-face.ts");
  const door = app.load("src/lib/server/way-in.ts");
  /** Whether a code is a game's own (a `--root` from before there were any says no). */
  const just = async (code) => fs.existsSync(path.join(ROOT, "src/lib/server/game-invites.ts")) && app.load("src/lib/server/game-invites.ts").isGameCode(code);
  /** Who's asking, as the signed-in layout tells the page ((new)/(in)/layout.tsx). */
  const meOf = async (headers) => {
    const s = await auth.api.getSession({ headers: new Headers({ cookie: headers.cookie ?? "" }) });
    if (!s) return null;
    const face = await readOwnFace(s.user.id);
    return { way: door.wayInMe(s.user), id: s.user.id, name: s.user.name || s.user.username || "", isSuperAdmin: s.user.role === "admin", viewingAs: null, impersonating: false, impersonatingUntil: null, face, hub: face?.hub ?? null };
  };
  const server = http.createServer(async (q, r) => {
    const at = new URL(q.url, `http://127.0.0.1:${port}`);
    try {
      if (at.pathname.startsWith("/api/")) {
        const from = performance.now();
        const body = await new Promise((ok) => ((parts) => (q.on("data", (d) => parts.push(d)), q.on("end", () => ok(Buffer.concat(parts)))))([]));
        const res = await app.answer(q.method, at, { headers: q.headers, body: body.length ? body : undefined });
        const bytes = Buffer.from(await res.arrayBuffer());
        asked.push([q.method, at.pathname + at.search, res.status, Math.round(performance.now() - from)]);
        const headers = Object.fromEntries(res.headers);
        const cookies = res.headers.getSetCookie();
        r.writeHead(res.status, { ...headers, ...(cookies.length ? { "set-cookie": cookies } : {}) });
        return r.end(bytes);
      }
      if (at.pathname === "/page.js" || at.pathname === "/page.css") return r.writeHead(200, { "content-type": TYPES[path.extname(at.pathname)] }).end(at.pathname === "/page.js" ? made.js : made.css);
      // (A `--root` that's the source alone, `git archive <commit> src db`, has this checkout's pictures.)
      const pictures = path.join(fs.existsSync(path.join(ROOT, "public")) ? ROOT : HERE, "public");
      const pub = path.join(pictures, decodeURIComponent(at.pathname));
      if (path.extname(pub) && pub.startsWith(pictures)) {
        if (!fs.existsSync(pub)) return r.writeHead(404).end();
        r.writeHead(200, { "content-type": TYPES[path.extname(pub)] ?? "application/octet-stream" });
        return void fs.createReadStream(pub).pipe(r);
      }
      if (at.pathname.startsWith("/__just/")) return r.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(await just(at.pathname.slice(8))));
      const { way = null, ...who } = (await meOf(q.headers)) ?? {};
      const me = way && who;
      if (at.pathname === "/__me") return r.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(me));
      // (Google's button is a production key's.)
      const outside = /^\/(signin|start|join|about|terms)\b/.test(at.pathname) || (LETTERS && /^\/(?!home$|desk$|chat$|play$)[A-Za-z0-9]{4}$/.test(at.pathname));
      const wayIn = { me: way, google: false, reset: door.resetBy(), signups: await door.signupMode() };
      r.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
      r.end(`<!doctype html><html lang="en" class="dark h-full antialiased"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>Here</title>${me ? boot : ""}${FONTS}<link rel="stylesheet" href="/page.css"><style>:root{--font-archivo:"Archivo"}</style></head><body class="min-h-full flex flex-col bg-background"><div id="root">${me || outside ? "" : "<p data-signed-out>Signed out</p>"}</div><script>globalThis.__ME=${JSON.stringify(me).replace(/</g, "\\u003c")};globalThis.__WAY=${JSON.stringify(wayIn).replace(/</g, "\\u003c")}</script>${me || outside ? '<script src="/page.js"></script>' : ""}</body></html>`);
    } catch (e) {
      console.error(`${q.method} ${at.pathname}: ${e.stack ?? e}`);
      if (!r.headersSent) r.writeHead(500, { "content-type": "application/json" });
      r.end(JSON.stringify({ error: String(e.message ?? e) }));
    }
  });
  await new Promise((ok, no) => server.once("error", no).listen(port, "127.0.0.1", ok));
  return { url: `http://127.0.0.1:${port}`, app, asked, close: async () => (server.closeAllConnections(), await new Promise((ok) => server.close(ok)), await app.close()) };
}
module.exports = { serve, build };

if (require.main === module) {
  // The clock and ESPN's kept answers have to be there before anything else is: started again with them, once.
  const early = [arg("clock") && "fake-clock.cjs", arg("espn") && "espn-kept.cjs"].filter(Boolean);
  if (early.length && !process.env.PAGE_HERE) {
    const env = { ...process.env, PAGE_HERE: "1", ...(arg("clock") ? { GYS_CLOCK_FILE: path.resolve(arg("clock")) } : {}), ...(arg("espn") ? { GYS_ESPN_KEPT: path.resolve(arg("espn")), GYS_ESPN_ONLY: process.env.GYS_ESPN_ONLY ?? "1" } : {}) };
    const kid = require("child_process").spawn(process.execPath, [...early.flatMap((f) => ["--require", arg(f === "espn-kept.cjs" ? "espn-kept" : "fake-clock", path.join(__dirname, f))]), __filename, ...args], { stdio: "inherit", env });
    kid.on("exit", (code) => process.exit(code ?? 1));
    for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => kid.kill(s));
  } else
    serve({ port: Number(arg("port", "3158")), db: arg("db") || undefined, site: arg("site") || undefined }).then(
      (s) => console.log(`up: ${s.url}`),
      (e) => (console.error(e), process.exit(1))
    );
}
