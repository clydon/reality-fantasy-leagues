/** Your moves (dock.tsx), each game's `todo` in the tabs' order: the next one after `at` that still needs you, round to the first; null when none does. */
export function nextToDo(todo: boolean[], at: number): number | null {
  for (let k = 1; k < todo.length; k++) {
    const i = (at + k) % todo.length;
    if (todo[i]) return i;
  }
  return null;
}
