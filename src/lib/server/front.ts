import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { DEFAULT_SIGNUPS, type SignupMode } from "@/lib/signups";
import { signupMode } from "./way-in";

// gameyourshow.com for somebody who isn't signed in (docs/PLAN-front-door.md): a file, made with gameyourshow.com/play's (scripts/play/build.js)
// and in the release beside them. It asks the app for nothing. What the app adds as it hands it out is one word, who gets in
// (src/lib/signups.ts), so what the page says happens after signing up is always what does.

/** Where the pages were built: in a release beside server.js, on a development PC under .play. */
const DIRS = () => ["play", ".play"].map((d) => path.join(/* turbopackIgnore: true */ process.cwd(), d));
const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8" };

/** One of the built files, or null: a name inside the folder and nowhere else. */
async function built(name: string): Promise<{ body: Buffer; type: string } | null> {
  if (!/^[\w-]+(\/[\w-]+)*(\.[\w-]+)+$/.test(name)) return null;
  for (const dir of DIRS()) {
    const file = path.join(/* turbopackIgnore: true */ dir, name);
    const is = await stat(/* turbopackIgnore: true */ file).catch(() => null);
    if (is?.isFile()) return { body: await readFile(/* turbopackIgnore: true */ file), type: TYPES[path.extname(name)] ?? "application/octet-stream" };
  }
  return null;
}

/** Asked of the database at most this often: a page a stranger opens costs a line of text. */
const KEEP_MS = 30_000;
let who: { mode: SignupMode; at: number } | null = null;

async function mode(): Promise<SignupMode> {
  if (who && Date.now() - who.at < KEEP_MS) return who.mode;
  // The database away: what was last so, else what's so by itself. The page is never held up for it.
  const m = await Promise.race([signupMode().catch(() => null), new Promise<null>((ok) => setTimeout(() => ok(null), 800))]);
  who = { mode: m ?? who?.mode ?? DEFAULT_SIGNUPS, at: Date.now() };
  return who.mode;
}

/** Whether friends can start a room at /play right now: the one switch Caddy goes by too (scripts/server/Caddyfile), a file on the machine. */
const ROOMS_ON = process.env.ROOMS_ON_FILE || "/opt/gys/rooms-on";
export const roomsOn = () => stat(/* turbopackIgnore: true */ ROOMS_ON).then(() => true, () => false);

/** Whether there's a front page to hand out. Both taken away (docs/RELEASE-FRONT-DOOR.md, "To take it down"), the page from before them is back. */
export const hasFrontPage = async () => !!((await built("lobbies.html")) ?? (await built("front.html")));

/** The front page from before the lobbies, or null where there isn't one: what gameyourshow.com is again wherever lobbies.html is taken away. Read each time: it's 60 KB, and taking the file away takes the page down at once. */
export async function frontPage(): Promise<Response | null> {
  return handed((await built("front.html"))?.body.toString("utf8"));
}
/** The one that opens onto the lobbies (docs/PLAN-lobbies.md; src/front2/first), with what's on now written into it: gameyourshow.com for anybody who isn't signed in, and /front for whoever is. */
export async function lobbiesFrontPage(signedIn = false): Promise<Response | null> {
  const file = (await built("lobbies.html"))?.body.toString("utf8");
  // Somebody who has an account came from Games, and that's their way back: they're not asked to sign up.
  const html = signedIn ? file?.replace(/<nav class="k-ways">[\s\S]*?<\/nav>/, '<nav class="k-ways"><a class="k-in" href="/games">Games</a></nav>') : file;
  // (Brought in as it's asked for: whoever only wants to know whether the rooms are open, below, has no need of all it reads.)
  return handed(html && (await (await import("./front-wall")).withWall(html)));
}
async function handed(html: string | undefined): Promise<Response | null> {
  if (!html) return null;
  return new Response(html.replace("<html ", `<html data-signups="${await mode()}"${(await roomsOn()) ? " data-rooms" : ""} `), {
    headers: { "content-type": TYPES[".html"], "cache-control": "no-cache, private", vary: "Cookie", "x-content-type-options": "nosniff", "x-frame-options": "DENY" },
  });
}

/** gameyourshow.com/play and the files of both pages, where nothing stands in front of the app to hand them out (Caddy does on the server:
 *  scripts/server/Caddyfile). Null for anything that isn't one. */
export async function playFile(name: string): Promise<Response | null> {
  const f = await built(name || "index.html");
  if (!f) return null;
  // The page's own address is the only one of its to be found by a search: the files it's made of are the same page again.
  const hidden = name.endsWith(".html") ? { "x-robots-tag": "noindex, nofollow" } : null;
  const kept = name.startsWith("_/") ? "public, max-age=31536000, immutable" : name.startsWith("a/") ? "public, max-age=2592000" : "no-cache";
  return new Response(new Uint8Array(f.body), { headers: { "content-type": f.type, "cache-control": kept, ...hidden, "x-content-type-options": "nosniff", "x-frame-options": "DENY" } });
}
