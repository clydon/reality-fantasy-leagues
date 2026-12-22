// What a game's sheets say of points that would tell a still-in castaway's secret role (the Traitors' faction: episode-view.ts telling): the
// points are the game's own, told all along, so a sheet that says "+6" and "Nothing recorded" would be false. What they were for waits until
// they've left. In a file of its own so the screens that work a night out on the phone (new/show/record/moments.ts) needn't carry the engine.

/** The name a held moment's points go by until they've left. Never what it was. */
export const TOLD_LATER = "Told once they've left";
/** The same line's key among a game's moments. */
export const TOLD_LATER_KEY = "toldLater";
