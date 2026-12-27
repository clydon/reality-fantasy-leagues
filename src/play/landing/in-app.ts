import { SITE } from "../base";

/** To somewhere in the app: past signing in first, for whoever isn't, and then there. */
export const inApp = (here: boolean, to: string) => (here ? to : `${SITE}/signin?next=${encodeURIComponent(to)}`);
