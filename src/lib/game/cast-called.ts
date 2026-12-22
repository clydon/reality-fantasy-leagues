/** A castaway's name where room is short, for the words the server says (Home's "Your winner: Mike"). One place on purpose: the Tonight
 *  build's "goes by" name (cast-name.js `calledOf`, "Kilby" for Danny Kilby) takes this over when it merges. Never cut a castaway's
 *  name to its first word anywhere else; the screens' own is new/show/moves.ts castName. */
export const castCalled = (name: string): string => name.split(" ")[0];
