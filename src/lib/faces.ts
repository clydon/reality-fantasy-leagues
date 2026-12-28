// Everyone's face (the user, 2026-12-25: "I also want to rethink the avatars, I think the animals are too juvenile. I want that implemented soon. Minor customization
// (base, eyes, hair, mouth, color)"): drawn from a few words (src/lib/face/draw.ts), all in the person's own color. Only the choice is kept (user_settings.face), never an
// image; a picture somebody uploaded (user_pictures) shows over it. Pure: the server and the rooms check and resolve choices with it, the screens draw with it.
//
// A choice, as kept:
//   "own:cat.duck.shades.gum"   a face somebody made: who, what's on top, eyes, mouth, by the drawing's own names
//   null                        nobody's made one: dealt from their id, and never one that's a person (nobody's looks are guessed)
//   "initial"                   their initial on their color, from before; still drawn, offered nowhere
// Anything else reads as null: the animals from before December 2026 ("animal:fox"), Open Peeps before them, and whatever isn't on the lists. No migration.
//
// A face as it's drawn has a seed: that same code with no "own:", or BOT_FACE, or one of the party's computers ("bot.viking.sharp.teeth").
import { BASES, BOT, EYES, isHuman, MOUTH, shuffledTops, TOP, topsOf, type FaceSpec } from "./face/draw";
import { shuffledColours } from "./people";

/** A computer player's face, which no person can wear. */
export const BOT_FACE = BOT;

export type FaceChoice = string | null;
/** The parts of a face, by name. */
export type FaceParts = Pick<FaceSpec, "base" | "hair" | "eyes" | "mouth">;

const OWN = "own:";
export const codeOf = (f: FaceParts) => `${f.base}.${f.hair}.${f.eyes}.${f.mouth}`;
/** A code's parts, each of them on the lists and right for the rest, or null: nothing a person sends is ever drawn but through here. */
export function partsOf(code: unknown): FaceParts | null {
  if (typeof code !== "string" || code.length > 80) return null;
  const [base, hair, eyes, mouth, more] = code.split(".");
  return more === undefined && BASES.includes(base) && topsOf(base).includes(hair) && EYES.includes(eyes) && MOUTH.includes(mouth) ? { base, hair, eyes, mouth } : null;
}
/** The choice for a face's code. */
export const ownFace = (code: string) => OWN + code;

/** Whether this is a choice someone may save: a face made of the parts there are, their dealt one back (null), or the initial they had. */
export function isFaceChoice(x: unknown): x is FaceChoice {
  return x === null || x === "initial" || (typeof x === "string" && x.startsWith(OWN) && partsOf(x.slice(OWN.length)) !== null);
}

/** A kept choice as it reads now: one that's no longer a choice is null. */
export function choiceOf(raw: unknown): FaceChoice {
  return isFaceChoice(raw) ? raw : null;
}

/** What a face that's dealt can have: nobody who's a person, and nothing that starts somebody off sad, cross or dead. Written out, since a name put in or taken out
 *  here changes the face of everybody who never made one: a new part goes on the drawing's lists and not on these. */
const DEALT = {
  base: "alien cat bear frog ghost pumpkin tv toast cactus popcorn octopus pizza monster donut dog rabbit fox panda owl shark dino snowman egg burger avocado pineapple icecream mug planet football bag astronaut".split(" "),
  hair: "none crop part curls afro long bob bun spacebuns pigtails mohawk spikes beehive cap beanie tophat cowboy party wizard viking propeller chef headphones jester flower sprout egg duck halo horn mushroom bow cone raincloud antlers fin wavy bangs shoulder ponytail braids pixie buzz slick quiff mullet locs bowl hightop ringlets widow headband bandana bucket beret fedora bowler hardhat santa pirate grad trapper helmet knight sunvisor flowers laurel towel showercap nest pancakes candle balloon ufo bulb kitten snail butterfly umbrella question banana snow".split(" "),
  eyes: "open happy calm wink lashes side googly hearts stars glasses shades visor starshades movie monocle brows skeptic small wide lookup sleepy crossed square lennon aviators reading cateye hearted goggles eyeblack pixels".split(" "),
  mouth: "smile smirk oh grin teeth buck tongue gum whistle rose bill mustache handlebar half laugh braces stubble goatee pencil walrus muttonchops toothpick lollipop straw munch blower harmonica beak".split(" "),
};
/** Numbers of its own for a word: the same ones every time. */
export function dice(of: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < of.length; i++) h = Math.imul(h ^ of.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** The face somebody's id is dealt; `again`: the next one, where somebody near them has it. */
export function dealtFace(id: string, again = 0): string {
  const roll = dice(again ? `${id} ${again}` : id), any = (xs: readonly string[]) => xs[Math.floor(roll() * xs.length)];
  const base = any(DEALT.base);
  return codeOf({ base, hair: any(DEALT.hair.filter((t) => topsOf(base).includes(t))), eyes: any(DEALT.eyes), mouth: any(DEALT.mouth) });
}
/** Any face at all, people too, on a color to go with it: Shuffle's. */
export function anyFace(roll: () => number = Math.random): FaceParts & { colour: string } {
  const any = (xs: readonly string[]) => xs[Math.floor(roll() * xs.length)], base = any(BASES);
  return { base, hair: any(shuffledTops(base)), eyes: any(EYES), mouth: any(MOUTH), colour: any(shuffledColours(isHuman(base))) };
}

/** Nothing on top, or everyday hair: what a person and a slice of toast each have their own of. */
const PLAIN = ["none", "crop", "part", "curls", "afro", "long", "bob", "bun", "sides"];
const THEIRS: Record<string, string> = { woman: "long", man: "part", older: "sides", round: "curls", square: "crop", long: "bob", freckles: "bangs" };
/** Another base in the same clothes: whatever they had on stays wherever it fits. Somebody bald becomes a person with hair, and the other way about. */
export function onto(f: FaceParts, base: string): FaceParts {
  const same = isHuman(base) === isHuman(f.base) || !PLAIN.includes(f.hair);
  return { ...f, base, hair: same && topsOf(base).includes(f.hair) ? f.hair : same ? "none" : (THEIRS[base] ?? "none") };
}

/**
 * The seed someone's face is drawn from, or null where their initial shows. `face` as resolved (resolveFaces) where it's known; a bare null
 * is the one their id is dealt (someone outside your couches).
 */
export function faceSeed(userId: string, face: FaceChoice | undefined): string | null {
  const f = choiceOf(face);
  if (f === "initial") return null;
  return f ? f.slice(OWN.length) : dealtFace(userId);
}

/** What tells two faces apart across a room, whatever their eyes are: who, and what's on top. */
export const shape = (code: string) => code.slice(0, code.indexOf(".", code.indexOf(".") + 1));

/** The face of somebody a phone, a room or a kept night wrote down: theirs, or the one they're dealt where it's from when everybody was an animal (or isn't one). */
export function faceFrom(x: { face?: unknown; id?: unknown; animal?: unknown; name?: unknown }): string {
  return partsOf(x.face) ? (x.face as string) : dealtFace(typeof x.id === "string" ? x.id : `${x.animal ?? ""}${x.name ?? ""}`);
}

/** The first face dealt to them that nobody in `worn` (shapes) has. (There are hundreds: a couch never runs out.) */
export function dealtBeside(id: string, worn: ReadonlySet<string>): string {
  let code = dealtFace(id);
  for (let i = 1; i < 400 && worn.has(shape(code)); i++) code = dealtFace(id, i);
  return code;
}

/**
 * Everyone's face among these people (everyone on your couches: the home read's, and the server's own-face and profile reads, so a person is the
 * same on every page). One somebody made is theirs, whoever else made the same. Then everybody who never did has the one their id is dealt, or their
 * next where somebody here has it: in the order of their ids, so nobody's face moves as a list reorders. Answers each one's as drawn: "own:<code>"
 * or "initial", never null.
 */
export function resolveFaces(people: { id: string; face: unknown }[], worn: Iterable<string> = []): Map<string, string> {
  const sorted = [...new Map(people.map((p) => [p.id, p])).values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const taken = new Set(worn);
  const out = new Map<string, string>();
  for (const p of sorted) {
    const f = choiceOf(p.face);
    if (!f) continue;
    out.set(p.id, f);
    if (f !== "initial") taken.add(shape(f.slice(OWN.length)));
  }
  for (const p of sorted) {
    if (out.has(p.id)) continue;
    const code = dealtBeside(p.id, taken);
    taken.add(shape(code));
    out.set(p.id, ownFace(code));
  }
  return out;
}

/** The same, where some are yours (`own`: you and your couches') and others only passing: in a game of yours, or come by a watch along's letters. Whoever's
 *  passing gives way, so a stranger dealt the frog in the duck never makes somebody of yours another face. */
export function resolveNear(own: { id: string; face: unknown }[], passing: { id: string; face: unknown }[]): Map<string, string> {
  const drawn = resolveFaces(own);
  const rest = passing.filter((p) => !drawn.has(p.id));
  if (!rest.length) return drawn;
  return new Map([...drawn, ...resolveFaces(rest, [...drawn.values()].filter((f) => f !== "initial").map((f) => shape(f.slice(OWN.length))))]);
}

/** One of the party's computers, by what it has on and its eyes: "bot.viking.sharp.teeth". */
const isBot = (seed: string) => seed === BOT_FACE || seed.startsWith(`${BOT}.`);
/** A seed and a colour as the drawing takes them. Anything that isn't one of either is the plainest there is. */
export function specOf(seed: string, colour: string | null): FaceSpec {
  const own = colour && /^#[0-9a-f]{6}$/i.test(colour) ? colour : null;
  if (isBot(seed)) {
    const [, hair = "none", eyes = "open", mouth = "flat"] = seed.split(".");
    return { base: BOT, hair: TOP.includes(hair) ? hair : "none", eyes: EYES.includes(eyes) ? eyes : "open", mouth: MOUTH.includes(mouth) ? mouth : "flat", colour: seed === BOT_FACE ? null : own };
  }
  return { ...(partsOf(seed) ?? { base: "cat", hair: "none", eyes: "open", mouth: "smile" }), colour: own ?? "#8590a6" };
}
