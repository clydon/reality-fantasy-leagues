// Where the page's own files are (scripts/play/build.js says: "/play/" today, its own address once there are rooms). Nothing in it asks for
// anything else of the site it's on.
declare const __BASE__: string;
export const BASE = typeof __BASE__ === "string" ? __BASE__ : "/play/";
/** One of the animals there were before people made their own faces: the front page from then (src/front, off) still draws with them. */
export const animalSrc = (name: string) => `${BASE}a/${name}.svg`;
/** The app, for whoever wants it. */
export const SITE = "https://www.gameyourshow.com";
