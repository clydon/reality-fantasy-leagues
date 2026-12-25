// Everyone's face (BACKLOG 600; the user, 2026-12-20: "start assigning users random avatars (and allow them to upload their own or
// pick from the bunch as long as no one else on the couch has the same) it makes user's squares more identifiable"). Since release 1.3
// the faces are animals (the user, 2026-12-21: "this one honestly is a little creepy", "I like non human options", "go with Fluent
// Flat animals. If there's only a set number of options make sure the UI doesn't repeat them"): Microsoft's Fluent Emoji, Flat style
// (MIT; public/art/faces/animals-v1, its LICENSE.txt and docs/VISUAL-ASSETS.md), each on the person's colour. A computer player wears
// Fluent's robot, which no person can wear, so a bot is always plain to see. Only the choice is kept (user_settings.face, migration
// 0485), never an image. Pure: the server checks and resolves choices with it, the screens draw with it.
//
// A choice, as kept:
//   null            your default: the animal your id picks, or the next free one where someone on your couches has it
//   "animal:fox"    an animal you picked
//   "initial"       your initial on your colour
// A picture you uploaded (user_pictures) shows over any of them. A kept choice from before 1.3 ("openPeeps:peep-7") reads as null: that
// art is gone, so your face is your default animal until you pick again (choiceOf; no migration).

export const FACE_STYLE = "animal";

/** The animals, face-forward first: each once in the picker, one each on a couch. Their files: /art/faces/animals-v1/<name>.svg. */
export const ANIMALS = [
  "dog", "cat", "fox", "bear", "panda", "koala", "tiger", "lion", "cow", "pig", "frog", "monkey", "rabbit", "mouse", "hamster", "wolf",
  "unicorn", "owl", "penguin", "chick", "raccoon", "boar", "horse", "dragon", "polar-bear", "hedgehog", "sloth", "otter", "chicken",
  "octopus", "gorilla", "orangutan", "zebra", "moose", "bison", "beaver", "skunk", "parrot", "peacock", "shark", "whale", "dolphin",
  "fish", "turtle", "butterfly", "ladybug", "bee", "elephant", "crab", "snail",
] as const;
/** The picker's list (the animals). */
export const BUNCH: readonly string[] = ANIMALS;
/** A computer player's face: never one of the animals. */
export const BOT_FACE = "robot";

/** Where a face's drawing is (a seed: one of the animals, or the robot). Versioned: a browser keeps it for good. */
export const faceSrc = (seed: string): string => `/art/faces/animals-v1/${seed}.svg`;

export type FaceChoice = string | null;

/** Whether this is a choice someone may save: their default back (null), their initial, or one of the animals. */
export function isFaceChoice(x: unknown): x is FaceChoice {
  return x === null || x === "initial" || (typeof x === "string" && x.startsWith(`${FACE_STYLE}:`) && BUNCH.includes(x.slice(FACE_STYLE.length + 1)));
}

/** A kept choice as it reads now: one that's no longer a choice (an Open Peeps face from before 1.3, anything unknown) is null. */
export function choiceOf(raw: unknown): FaceChoice {
  return isFaceChoice(raw) ? raw : null;
}

/** The choice for one of the animals. */
export const bunchFace = (seed: string): string => `${FACE_STYLE}:${seed}`;

/** The animal someone's id picks (where nobody near them has it first). */
export function defaultAnimal(userId: string): string {
  let h = 0;
  for (const c of userId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return ANIMALS[h % ANIMALS.length];
}

/**
 * The seed someone's face is drawn from (an animal), or null where their initial shows. `face` as resolved (resolveFaces) where it's
 * known; a bare null is their id's animal (someone outside your couches).
 */
export function faceSeed(userId: string, face: FaceChoice | undefined): string | null {
  const f = choiceOf(face);
  if (f === "initial") return null;
  if (f) return f.slice(FACE_STYLE.length + 1);
  return defaultAnimal(userId);
}

/** The first animal from this one on that nobody in `worn` has, as a choice; the initial where they all are. */
export function freeFace(from: string, worn: ReadonlySet<string>): string {
  const start = Math.max(0, (ANIMALS as readonly string[]).indexOf(from));
  for (let i = 0; i < ANIMALS.length; i++) {
    const f = bunchFace(ANIMALS[(start + i) % ANIMALS.length]);
    if (!worn.has(f)) return f;
  }
  return "initial";
}

/**
 * One face each among these people (everyone on your couches: the home read's, and the server's own-face and profile reads, so a
 * person is the same animal on every page): an animal someone picked is theirs (the first in `people`'s order where two picked one:
 * sorted ids, so nobody's face moves as a list reorders); then each default takes its id's animal, else the next free one in the
 * animals' order; none left, the initial. Answers each one's face as drawn: "animal:<name>" or "initial", never null.
 */
export function resolveFaces(people: { id: string; face: unknown }[]): Map<string, string> {
  const sorted = [...new Map(people.map((p) => [p.id, p])).values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const worn = new Set<string>();
  const out = new Map<string, string>();
  for (const p of sorted) {
    const f = choiceOf(p.face);
    if (f === "initial") out.set(p.id, f);
    else if (f && !worn.has(f)) {
      worn.add(f);
      out.set(p.id, f);
    }
  }
  for (const p of sorted) {
    if (out.has(p.id)) continue;
    const pick = freeFace(defaultAnimal(p.id), worn);
    if (pick !== "initial") worn.add(pick);
    out.set(p.id, pick);
  }
  return out;
}

/** The same, where some are yours (`own`: you and your couches') and others only passing: in a game of yours, or come by a watch along's letters. Theirs give way,
 *  so a stranger who picked the dog too never makes somebody of yours another animal. */
export function resolveNear(own: { id: string; face: unknown }[], passing: { id: string; face: unknown }[]): Map<string, string> {
  const drawn = resolveFaces(own);
  const rest = passing.filter((p) => !drawn.has(p.id));
  if (!rest.length) return drawn;
  const worn = new Set([...drawn.values()].filter((f) => f !== "initial"));
  return resolveFaces([...[...drawn].map(([id, face]) => ({ id, face })), ...rest.map((p) => ({ id: p.id, face: worn.has(choiceOf(p.face) ?? "") ? null : p.face }))]);
}

/** One face each on a page, over faces already resolved where they're known (a stranger's null takes a free one). */
export function distinctFaces(people: { id: string; face: FaceChoice | undefined }[]): Map<string, string> {
  return resolveFaces(people);
}
