/** While you watch something by yourself (src/new/just-me.ts), each request says only that much of where you are: "game" or "episode". The page's address, which a
 *  request says by itself, would say which, on the site's own list of who's been here (server/visits.ts). */
export const ALONE_HEADER = "x-gys-alone";
