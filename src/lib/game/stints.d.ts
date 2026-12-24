/** Whether a result's event type says someone came back into the game (a rulebook's `<twist>CameBack`). */
export function isReturn(eventType: unknown): boolean;
/** One of somebody's nights: an episode they left in, or came back in. */
export interface Night<X = unknown> {
  n: number;
  /** How they left in it, if they did: whatever the caller has, handed back on the stint. */
  out?: X | null;
  /** They came back into the game in it. */
  back?: boolean;
}
export interface Stint<X = unknown> {
  /** The episode they came back in; null for the spell from the season's start. */
  from: number | null;
  /** The episode they left in; null while they're in. */
  out: number | null;
  exit: X | null;
}
/** One person's stints from their nights in order, and what couldn't be right: an exit while out, a return while in. */
export function stintsOf<X = unknown>(nights: Night<X>[]): { stints: Stint<X>[]; doubts: { n: number; what: "exit" | "return" }[] };
