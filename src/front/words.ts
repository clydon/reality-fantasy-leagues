import type { SignupMode } from "../lib/signups";

/** What the front page says happens after signing up, for each way of letting people in (src/lib/signups.ts): the desk's setting picks one. */
export const AFTER: Record<SignupMode, string> = {
  open: "Free. Make an account and you’re in",
  invites: "We’re letting people in a few at a time. This puts you on the list; a friend’s invite gets you straight in",
  approve: "We’re letting people in a few at a time. This puts you on the list",
};
