/** "tonight", "today" or "tomorrow", said of something still to air, and null where it's another day. By `zone`'s own days (the phone's where none's given); an evening's is from five. Its own file, with nothing
 *  else in it, since the front page's own code says it again by the phone's clock (src/front2/first/main.js). tests/lobby-tiles.test.js. */
export function dayWord(iso: string | null, now: number, zone?: string): "tonight" | "today" | "tomorrow" | null {
  const at = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(at)) return null;
  const day = (t: number) => new Date(t).toLocaleDateString("en-CA", { timeZone: zone });
  // (From noon to noon, and not 24 hours on: on the night the clocks change that can be two days, or none.)
  const noon = (t: number) => Date.parse(`${day(t)}T12:00:00Z`);
  const days = Math.round((noon(at) - noon(now)) / 86_400_000);
  if (days === 1) return "tomorrow";
  if (days !== 0) return null;
  return Number(new Date(at).toLocaleTimeString("en-US", { hour: "2-digit", hourCycle: "h23", timeZone: zone }).slice(0, 2)) >= 17 ? "tonight" : "today";
}
