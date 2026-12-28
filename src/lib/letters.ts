import { LETTERS } from "../../rooms/src/protocol";

// The four letters on a couch's own watch along (docs/design-round/one-room-shape.md, step 3), at gameyourshow.com/AKRM. A party has four letters there too
// (rooms/), of eighteen: no vowel, nor S, V or Y. Ours always begin with one of the four below, then three of the party's, so no address is ever both: the
// server's own rule for a party's (scripts/server/Caddyfile) has never matched one of these, and it's as it was. tests/letters.test.js reads that rule.
//
// A private lobby of a show's episode has four too (server/show-lobbies.ts), at gameyourshow.com/KSRM: of the party's eighteen and S and V, with at least one of those two somewhere in it. A party's never
// has either, and a couch's begins with a vowel or a Y, so the three are told apart by looking.
//
// (Only the first can be a vowel, so no page of ours is ever one either: /home, /desk.)

export const FIRST = "AEUY";
const OURS = new RegExp(`^[${FIRST}][${LETTERS}]{3}$`);
const PARTYS = new RegExp(`^[${LETTERS}]{4}$`);
/** What a private lobby's letters are of. */
export const LOBBYS = `${LETTERS}SV`;
const A_LOBBYS = new RegExp(`^(?=.*[SV])[${LOBBYS}]{4}$`);

/** Whether four letters are a couch's own, or a party's: told apart before anything's asked. */
export const isOurs = (x: string): boolean => OURS.test(x);
export const isPartys = (x: string): boolean => PARTYS.test(x);
export const isLobbys = (x: string): boolean => A_LOBBYS.test(x);

/** As somebody types them, or pastes the whole address: capitals, its last four, an O a Q and an I an L, as a party's are (src/play/room/link.ts). */
export const tidyLetters = (x: string): string =>
  x
    // (No address is longer. Uncut, a hundred thousand question marks took the whole server six seconds to read: 2026-12-28.)
    .slice(0, 300)
    .toUpperCase()
    .trim()
    .replace(/[?#].*$/, "")
    .replace(/^.*\/(?=[A-Z0-9]{4}$)/, "")
    .replace(/[O0]/g, "Q")
    .replace(/[I1]/g, "L")
    .replace(/[^A-Z]/g, "")
    .slice(0, 4);
