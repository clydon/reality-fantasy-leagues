// Where the page's own files are (scripts/play/build.js says: "/play/" today, its own address once there are rooms). Nothing in it asks for
// anything else of the site it's on.
declare const __BASE__: string;
export const BASE = typeof __BASE__ === "string" ? __BASE__ : "/play/";
/** One of the animals, or the robot (src/lib/faces.ts). */
export const animalSrc = (name: string) => `${BASE}a/${name}.svg`;
/** The app, for whoever wants it. */
export const SITE = "https://www.gameyourshow.com";
