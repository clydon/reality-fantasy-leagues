// A person's name as everyone sees it (the user, 2026-12-08: "Yes let's do display name" ... "No last names. I think we can have some
// arbitrary character limit"): the first word of their display name (user.name: set at sign-up, defaulting to the username,
// changeable), else their username, at most MAX_NAME characters. Every seat a game names, every face's name and every line that says who
// did something reads it, in code (personName) and in SQL (PERSON_NAME_SQL).

/** The most a name (display or username) is shown with, and the most the sign-up and account forms take. */
export const MAX_NAME = 15;

/** A person's first name (their display name's first word), else their username, else "Someone": at most MAX_NAME characters. */
export function personName(u: { name?: string | null; username?: string | null } | null | undefined): string {
  const first = (u?.name ?? "").trim().split(/\s+/)[0] ?? "";
  return (first || (u?.username ?? "").trim() || "Someone").slice(0, MAX_NAME);
}

/** The same in SQL, on a "user" row's alias. */
export const PERSON_NAME_SQL = (alias = "u") => `left(split_part(COALESCE(NULLIF(trim(${alias}.name), ''), ${alias}.username), ' ', 1), ${MAX_NAME})`;
