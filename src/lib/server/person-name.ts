// A person's name as everyone sees it (the user, 2026-12-08: "Yes let's do display name"): their display name (user.name: set at
// sign-up, defaulting to the username, changeable), else their username. Every seat a game names, every face's name and every line
// that says who did something reads it, in code (personName) and in SQL (PERSON_NAME_SQL).

/** A person's display name, else their username, else "Someone". */
export function personName(u: { name?: string | null; username?: string | null } | null | undefined): string {
  return (u?.name ?? "").trim() || (u?.username ?? "").trim() || "Someone";
}

/** The same in SQL, on a "user" row's alias: COALESCE(NULLIF(trim(u.name), ''), u.username). */
export const PERSON_NAME_SQL = (alias = "u") => `COALESCE(NULLIF(trim(${alias}.name), ''), ${alias}.username)`;
