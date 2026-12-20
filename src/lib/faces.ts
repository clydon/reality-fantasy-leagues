// Everyone's face (BACKLOG 600; the user, 2026-12-20: "start assigning users random avatars (and allow them to upload their own or
// pick from the bunch as long as no one else on the couch has the same) it makes user's squares more identifiable"). The style is
// Open Peeps (DiceBear's `openPeeps`, art by Pablo Stanley, CC0 1.0: no credit line needed), the user's pick from the sample sheet.
// A face is drawn in the browser from a seed (src/new/ui/face-art.ts); nothing about anyone leaves the app, and only the choice is
// kept (user_settings.face, migration 0485), never an image. Pure: the server checks a choice with it, the screens draw with it.
//
// A choice, as kept:
//   null               the face your id makes (everyone's by default)
//   "openPeeps:peep-7" a face you picked from the bunch
//   "initial"          your initial on your colour, as before faces
// A picture you uploaded (user_pictures) shows over any of them.

export const FACE_STYLE = "openPeeps";

/** The bunch to pick from: the same faces for everyone, so a face one person on a couch wears shows as taken to the others. */
export const BUNCH = Array.from({ length: 96 }, (_, i) => `peep-${i + 1}`);
/** How many of the bunch the picker shows at a time ("More faces" shows the next). */
export const BUNCH_PAGE = 23;

export type FaceChoice = string | null;

/** Whether this is a choice someone may save: their own face back (null), their initial, or one of the bunch. */
export function isFaceChoice(x: unknown): x is FaceChoice {
  return x === null || x === "initial" || (typeof x === "string" && x.startsWith(`${FACE_STYLE}:`) && BUNCH.includes(x.slice(FACE_STYLE.length + 1)));
}

/** The seed someone's face is drawn from, or null where their initial shows (they chose it). */
export function faceSeed(userId: string, face: FaceChoice | undefined): string | null {
  if (face === "initial") return null;
  if (typeof face === "string" && face.startsWith(`${FACE_STYLE}:`)) return face.slice(FACE_STYLE.length + 1);
  return userId;
}

/** The choice for one of the bunch. */
export const bunchFace = (seed: string): string => `${FACE_STYLE}:${seed}`;

/**
 * One face each on a couch: whoever wears a face someone listed before them already wears goes back to the face their id makes
 * (as two who chose one colour: show/people-look.tsx). `people` in a fixed order (sorted ids), so nobody's face moves as a list
 * reorders. Answers each one's face as drawn.
 */
export function distinctFaces(people: { id: string; face: FaceChoice | undefined }[]): Map<string, FaceChoice> {
  const worn = new Set<string>();
  const out = new Map<string, FaceChoice>();
  for (const p of people) {
    const f = p.face ?? null;
    if (typeof f === "string" && f !== "initial") {
      if (worn.has(f)) {
        out.set(p.id, null);
        continue;
      }
      worn.add(f);
    }
    out.set(p.id, f);
  }
  return out;
}
