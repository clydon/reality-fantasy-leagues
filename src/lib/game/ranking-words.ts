// How a ranking is said (Confidence picks). Pure; tests/plays-build.test.js.

/** What a ranking's places pay, as it's said: "5 points if your 1st goes home, then 4, 3, 2, 1"; a whole cast's, the first few of them. */
export function paysDown(top: number, each: number): string {
  const pays = Array.from({ length: top }, (_, i) => (top - i) * each);
  const then = pays.length > 7 ? `${pays.slice(1, 4).join(", ")} … ${each}` : pays.slice(1).join(", ");
  return pays.length ? `${pays[0]} ${pays[0] === 1 ? "point" : "points"} if your 1st goes home${then ? `, then ${then}` : ""}` : "";
}
