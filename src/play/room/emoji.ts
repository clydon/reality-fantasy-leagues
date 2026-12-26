// The emoji a party says with one tap (docs/PLAN-guests.md, "The foot"), and what it is for a line to be nothing else. Each goes as a line of the talk like any that's
// typed, so what holds a line back holds these: five seconds between, the filter, Mute, reports, whoever's silenced.
import { CROWD, type Line } from "../../../rooms/src/protocol";

/** What people want in the middle of a football game, four rows of seven, the likeliest first, each by what a screen reader says it is. Strangers use these rooms, so each was asked what
 *  somebody out to spoil one would do with it, alone and ten in a row, and these aren't here for the answer: any hand that's rude somewhere (thumbs up, crossed fingers, OK, a wave, horns);
 *  every animal (one's an insult in some language, and "goat" and "monkey" in this one); a clown, a bin, a skull, dung, a snowflake, anything ill or asleep, which are said of a person; ice, a
 *  brick wall, lightning, a yellow star, a clover, pizza and cheese, which stand for something else among people who'd use them so; fruit; weapons and bombs; every flag; hearts in one
 *  skin's color or another; and nothing that has a sex or a skin of its own. Older than 2019, or it's an empty box on an old phone. */
export const EMOJI: readonly (readonly [string, string])[] = [
  ["🎉", "Party popper"], ["🙌", "Hands up"], ["👏", "Clapping"], ["🔥", "Fire"], ["😂", "Laughing"], ["😱", "Screaming"], ["😭", "Crying"],
  ["🏈", "Football"], ["💪", "Strong"], ["🙏", "Please"], ["👀", "Eyes"], ["🤯", "Mind blown"], ["😬", "Yikes"], ["😡", "Angry"],
  ["🥳", "Party face"], ["🤩", "Starry eyes"], ["😎", "Cool"], ["😮", "Wow"], ["😅", "Phew"], ["😤", "Fired up"], ["💔", "Broken heart"],
  ["❤️", "Heart"], ["💯", "A hundred"], ["🏆", "Trophy"], ["🎁", "Gift"], ["🍿", "Popcorn"], ["🤔", "Hmm"], ["🥶", "Freezing"],
];
/** Across, at every width: 41 px each on the narrowest phone there is. */
export const ACROSS = 7;
/** The ones you've used lately, the last first and a row at the most, then the rest where they always are. */
export function withLately(lately: readonly string[]): readonly (readonly [string, string])[] {
  const mine = lately.flatMap((x) => EMOJI.filter(([e]) => e === x)).slice(0, ACROSS);
  return [...mine, ...EMOJI.filter((x) => !mine.includes(x))];
}
export const latelyAnd = (lately: readonly string[], x: string): string[] => [x, ...lately.filter((y) => y !== x)].slice(0, ACROSS);

/** More than this of them is a line like any other, at the size of one. */
const LARGE = 6;
const ONE = /(?:\p{Regional_Indicator}{2}|[0-9#*]\ufe0f?\u20e3|(?:\p{Extended_Pictographic}(?:\ufe0f|\p{Emoji_Modifier})|\p{Emoji_Presentation})(?:\u200d\p{Extended_Pictographic}(?:\ufe0f|\p{Emoji_Modifier})?)*)/gu;
/** Whether that's all a line is, whoever typed or tapped it: how many (1 to 6), or 0. */
export function onlyEmoji(text: string): number {
  const x = text.replace(/\s+/g, "");
  const n = x.match(ONE)?.length ?? 0;
  return n > 0 && n <= LARGE && !x.replace(ONE, "") ? n : 0;
}

/** Tapped faster than the room takes lines, these go together as the next one: this many. */
export const HELD_MOST = 5;
/** How it goes. The room says nothing twice in four minutes, so the second fire of a drive is two of them, and the third three, as anybody'd type it. */
export function asSaid(tapped: readonly string[], mine: readonly Pick<Line, "text" | "t">[], now: number): string {
  const lately = new Set(mine.filter((l) => now - l.t < CROWD.within).map((l) => l.text));
  let x = tapped.join("");
  if (tapped.every((e) => e === tapped[0])) for (let n = tapped.length; n < 3 && lately.has(x); n++) x += tapped[0];
  return x;
}
