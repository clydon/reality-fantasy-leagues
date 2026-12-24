// Which Home somebody has (user_settings.hub; docs/PLAN-hub.md, "Everybody's Home"): the new one, Channels, for everybody, whether or not they've ever
// said and whether or not they have a row there at all, but for whoever has put the older one back in Settings. That switch and the older Home go
// together, a release from now. Till then what's kept is read here and nowhere else (tests/whose-home.test.js).

/** What's kept: 'channels' for somebody who has turned the new one on, 'today' for the older one (migrations 0497 and 0512), null for somebody who has
 *  never said. A Home a phone has kept from before says null too. */
export const HOME_CHOICES = ["channels", "today"] as const;
export type HomeChoice = (typeof HOME_CHOICES)[number] | null;

export const onNewHome = (kept: string | null | undefined): boolean => kept !== "today";
/** How the switch is kept. */
export const keptAs = (newHome: boolean): HomeChoice => (newHome ? "channels" : "today");
