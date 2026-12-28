import { hateful } from "../../../rooms/src/filter";
import { meaningOf } from "../../../rooms/src/meaning";
import { HttpError } from "./http-error";
import { pool } from "./pool";

// What anybody types, wherever they type it (the user, 2026-12-26: "make sure that any user entry this is used (couch names, username, messages, chat, etc)"). Every
// write the app takes comes by way of api-route.ts, which has the words in it read here before the route has them: nothing new has to remember to ask. An account's own
// name comes by Better Auth instead, which asks `nameWontDo` (auth.ts), and a party's by its room (rooms/src/room.ts).
//
// Two looks, the party's own two: slurs and hate however they're spelled (rooms/src/filter.ts), and what it means (rooms/src/meaning.ts: OpenAI's free check, with
// OPENAI_KEY in the site's settings; without it, only the first). Swearing's fine. A couch is friends: they're told it won't go, and nobody's silenced behind their back.

export const WONT_GO = "That won't go. Try other words";
export const NAME_WONT = "That name won't do. Try another";

/** Not read: the desk's and machines' own, a password, a picture, and what's written to the admins alone, who may be told what somebody was called. A party's night has its
 *  own look at each name in it, and puts another in its place (nights.ts); a name the rooms send has been read by them. Nobody types in a show's public lobby (show-lobbies.ts): a tap there is ids and a key made
 *  of any letters at all, and now and then those spell something. */
const NOT = /^\/api\/(desk|library|lobbies|cron|previews?|preview-live|password|reports|me\/(password|push-subscriptions|phones|picture|league-art|early-access|where)|party\/nights|rooms\/came)(\/|$)/;
/** Where an AI's whole answer's pasted in: only what's short enough to have been typed. */
const PASTED = /^\/api\/seasons\/[^/]+\/(ask|catchup|fill|make|recaps|backstage\/(ask|apply|results|rules)|rulebook\/(check|suggest))(\/|$)/;
const LONG = 4_000;
const SHORT = 400;
/** The most of a body that's anybody's typing: more than this isn't somebody at a phone. */
const MOST = 400_000;
/** Something's name for itself: an id, a key, an address, a picture, a time. */
const MACHINE = /(^|[a-z])(Ids?|Key|Code|Slug|Token|Url|Src|Href|Photo|Image|At|Sig|Hash)$|^(ids?|key|code|slug|token|url|src|href|photo|image|art|event|league|endpoint|email|password|newPassword|currentPassword|at|sig|hash|colou?r|face|kind|type|state|status|tz|timeZone)$/;
/** What a person fills in themselves: these are asked about too. */
const TYPED = /^(name|teamName|username|displayName|displayUsername|title|label|text|message|note|caption|body|say|said|line|words?|ask|question|answer|answers|options|option|reason|what|detail|summary|x|by)$/;
const NAMES = /^(name|teamName|username|displayName|displayUsername)$/;

interface Entry {
  key: string;
  text: string;
}
/** The words in a write, each by the name of the box it was in. */
export function entriesIn(body: unknown, path: string): Entry[] {
  const out: Entry[] = [];
  const most = PASTED.test(path) ? SHORT : LONG;
  const look = (raw: unknown, key: string, deep: number) => {
    // (Its spaces run together, as every route's own trimming has them: a page of blanks after a word was a way past here. What's longer than anybody types is read as far as that goes.)
    const x = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim() : raw;
    if (typeof x === "string") {
      if (x.length > LONG && most === LONG) return look(x.slice(0, LONG), key, deep);
      if (x.length > 1 && x.length <= most && /\p{L}|\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(x) && !/^(https?:\/\/|data:)/i.test(x)) out.push({ key, text: x });
    } else if (x && typeof x === "object" && deep < 12) {
      for (const [k, v] of Object.entries(x)) {
        const at = Array.isArray(x) ? key : k;
        if (!MACHINE.test(at)) look(v, at, deep + 1);
        // A box's own name can be what was typed: { "Best hat": 3 }.
        if (!Array.isArray(x) && /\s/.test(k)) look(k, "label", deep + 1);
      }
    }
  };
  look(body, "", 0);
  return out;
}

/** Castaways whose own name's one of those ("Coon", "Dyke"): said with its capital, it's them. Looked up only once something's been stopped. */
let cast: { is: RegExp | null; till: number } | null = null;
async function castNames(): Promise<RegExp | null> {
  if (cast && Date.now() < cast.till) return cast.is;
  const { rows } = await pool.query("SELECT DISTINCT name FROM season_cast").catch(() => ({ rows: [] as { name: string }[] }));
  const words = [...new Set(rows.flatMap((r) => String(r.name).split(/[\s'’"“”().-]+/)))].filter((w) => /^\p{Lu}/u.test(w) && hateful(w));
  cast = { is: words.length ? new RegExp(`(?<![\\p{L}\\p{N}])(${words.map((w) => w.replace(/[^\p{L}\p{N}]/gu, "")).join("|")})(?=s?(?![\\p{L}\\p{N}]))`, "gu") : null, till: Date.now() + 600_000 };
  return cast.is;
}
const isBad = async ({ key, text }: Entry): Promise<boolean> => {
  const name = NAMES.test(key);
  return hateful(text, { name }) && hateful(text, { name, but: await castNames() });
};

/** Refuses a write with a slur or hate anywhere in it (400), in the words whoever typed it is told. Whatever a write says it is, it's read: a route takes it as JSON without asking, so one that called itself
 *  plain text went by unread (2026-12-28). */
export async function readTyped(req: Request): Promise<void> {
  const path = new URL(req.url).pathname;
  if (NOT.test(path) || !req.body) return;
  let body: unknown;
  try {
    const raw = await req.clone().text();
    if (!raw) return;
    body = JSON.parse(raw);
  } catch {
    return; // Not one the route will take either. (A picture's here too.)
  }
  const all = entriesIn(body, path);
  if (all.reduce((n, e) => n + e.text.length, 0) > MOST) throw new HttpError(413, "That's too much at once.");
  await refuse(all);
}
async function refuse(all: Entry[]): Promise<void> {
  const no = (e: Entry) => new HttpError(400, NAMES.test(e.key) ? NAME_WONT : WONT_GO);
  for (const e of all) if (await isBad(e)) throw no(e);
  const asked = all.filter((e) => TYPED.test(e.key));
  if (!asked.length || !process.env.OPENAI_KEY) return;
  const means = await meaningOf(asked.map((e) => e.text.slice(0, 2_000)), process.env.OPENAI_KEY);
  const i = means.findIndex((m) => m?.hate);
  if (i >= 0) throw no(asked[i]);
}

/** Whether an account can't be called that (auth.ts). */
export async function nameWontDo(...names: (string | null | undefined)[]): Promise<boolean> {
  try {
    await refuse(names.filter((x): x is string => !!x?.trim()).map((text) => ({ key: "name", text })));
    return false;
  } catch {
    return true;
  }
}
/** For a check. */
export const forgetCast = () => (cast = null);
