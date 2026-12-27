import { othersLike, usernameFrom, USERNAME_SHORTEST } from "@/lib/usernames";
import { pool } from "./pool";

/** What the page that makes an account asks as a username's typed (welcome/username-field.tsx): whether nobody has it, and one nobody has where somebody does, or where it's too short to be one. */
export interface UsernameCheck {
  free: boolean;
  other: string | null;
}

export async function checkUsername(raw: string): Promise<UsernameCheck> {
  const name = usernameFrom(raw);
  const others = othersLike(name);
  const { rows } = await pool.query<{ username: string }>(`SELECT username FROM "user" WHERE username = ANY($1)`, [[name, ...others].map((n) => n.toLowerCase())]);
  const had = new Set(rows.map((r) => r.username));
  const free = name.length >= USERNAME_SHORTEST && !had.has(name.toLowerCase());
  return { free, other: free || !name ? null : (others.find((n) => !had.has(n.toLowerCase())) ?? null) };
}
