// Whether there are friends' rooms at gameyourshow.com/play, and the six bots who are always up for it.
//
// ROOMS: friends with four letters to send. The page says it only while they're open: who hands it out says so on it (`<html data-rooms>`, src/lib/server/
// front.ts), and with them shut it's you and the bots, and nothing anywhere offers more. On a page of our own it's drawn open, and #see-bots shows it shut.
const said = document.documentElement.dataset;
export const ROOMS = !/^#see-bots/.test(location.hash) && (said.rooms != null || said.signups == null);

const pet = (name, animal, colour) => ({ name, html: `<span class="k-face" style="background:${colour}"><img src="${animal}" alt=""></span>` });
/** Who said what to a touchdown before halftime (yours/party.js): /play's own engine's answers, on the game that comes with it (Denver at Las Vegas, December 20,
 *  two minutes from halftime: src/play/kept-game.json). */
export const COMPUTERS = [
  [pet("Rex", "a/shark.svg", "#5089c9"), "no"], [pet("Joy", "a/chick.svg", "#e86f9a"), "yes"], [pet("Ada", "a/elephant.svg", "#cfc8bb"), "no"],
  [pet("Gus", "a/moose.svg", "#f2804b"), "yes"], [pet("Max", "a/monkey.svg", "#a76bb0"), "no"], [pet("Ivy", "a/hedgehog.svg", "#8db85e"), "no"],
];
