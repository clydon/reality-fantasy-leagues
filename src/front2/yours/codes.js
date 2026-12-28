// The first box takes a show or a friend's code, since somebody told "go to gameyourshow.com and type KQ7RMX" types it in the first box they see. A couch's or
// a game's is six (src/lib/server/league-codes.ts: no I, O, 0 or 1); a room's is four, with no vowels and no S, V or Y, while there are rooms (kit/party.js ROOMS). tests/front-codes.test.js.
const SIX = /^[A-HJ-NP-Z2-9]{6}$/;
const FOUR = /^[BCDFGHJKLMNPQRTWXZ]{4}$/;

/** A private lobby's (src/lib/letters.ts isLobbys): four with an S or a V in them, rooms or none. */
const LOBBYS = /^(?=.*[SV])[BCDFGHJKLMNPQRSTVWXZ]{4}$/;

/** What's been typed, if it could be a code: { code, first }, where `first` is that it's likelier that than a show. `known`: it's a show we've heard of;
 *  `asked`: they've said it's a code. */
export function codeOf(typed, { known = false, asked = false, rooms = false } = {}) {
  const t = typed.trim();
  const code = t.toUpperCase();
  const room = (rooms && FOUR.test(code)) || LOBBYS.test(code);
  if (!room && !SIX.test(code)) return null;
  // Letters and numbers together, no vowel anywhere, or all of it in capitals (more than a name's first): nobody's show looks like that.
  const odd = room || (/\d/.test(code) && /[A-Z]/.test(code)) || !/[AEIOUY]/.test(code) || (t === code && /[A-Z]/.test(code));
  return { code, room, first: asked || (!known && odd) };
}
export const doorOf = ({ code, room }) => (room ? `https://gameyourshow.com/${code}` : `https://gameyourshow.com/join/${code}`);
