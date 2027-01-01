/** The feed's own asides, which a line has no room for. */
export const plainly = (x: string) =>
  x
    .replace(/^.*(reported in as eligible|Direct snap to [^.]*\.[^.]*)\.\s*/, "")
    .replace(/^(\S+) pass (short|deep) (left|middle|right) (?:intended )?for (\S+) INTERCEPTED by (\S+).*$/, "$1 for $4, picked off by $5")
    .replace(/ (to|at|ob at|pushed ob at|ran ob at) [A-Z]{2,3} \d+ for .*$/, "")
    .replace(/^(\S+) pass (short|deep) (left|middle|right) to (.+)$/, "$1 to $4, $2 $3")
    .replace(/ intended for /, " for ")
    .replace(/ for -?\d+ yards?, TOUCHDOWN.*$/, "")
    .replace(/\.(,|$)/g, "$1");
