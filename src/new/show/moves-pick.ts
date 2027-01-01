/** Your moves (dock.tsx), each game's `todo` in the tabs' order: the next one after `at` that still needs you, round to the first; null when none does. */
export function nextToDo(todo: boolean[], at: number): number | null {
  for (let k = 1; k < todo.length; k++) {
    const i = (at + k) % todo.length;
    if (todo[i]) return i;
  }
  return null;
}

/** Which of the quick lineups is lit, one at a time: the one tapped while it's still your lineup, else the first that is. A null one is Clear. */
export function litPreset(presets: [string, string[] | null][], starters: string[], tapped: string | null): string | null {
  const is = presets.filter(([, xs]) => (xs ? xs.length > 0 && starters.length === xs.length && xs.every((id) => starters.includes(id)) : starters.length === 0)).map(([w]) => w);
  return tapped != null && is.includes(tapped) ? tapped : (is[0] ?? null);
}
