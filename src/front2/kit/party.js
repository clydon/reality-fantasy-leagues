// Whether there are friends' rooms at gameyourshow.com/play, and the six bots who are always up for it.
//
// ROOMS: friends with four letters to send. The page says it only while they're open: who hands it out says so on it (`<html data-rooms>`, src/lib/server/
// front.ts), and with them shut it's you and the bots, and nothing anywhere offers more. On a page of our own it's drawn open, and #see-bots shows it shut.
const said = document.documentElement.dataset;
export const ROOMS = !/^#see-bots/.test(location.hash) && (said.rooms != null || said.signups == null);

const pet = (name, src) => ({ name, html: `<span class="k-face"><img src="${src}" alt=""></span>` });
/** Who said what to a touchdown before halftime (yours/party.js): /play's own engine's answers, on the game that comes with it (Denver at Las Vegas, December 20,
 *  two minutes from halftime: src/play/kept-game.json). */
export const COMPUTERS = [
  [pet("Rex", "a/face-rex.svg"), "no"], [pet("Joy", "a/face-joy.svg"), "yes"], [pet("Ada", "a/face-ada.svg"), "no"],
  [pet("Gus", "a/face-gus.svg"), "yes"], [pet("Max", "a/face-max.svg"), "no"], [pet("Ivy", "a/face-ivy.svg"), "no"],
];
