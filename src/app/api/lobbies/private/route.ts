import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { apiRoute } from "@/lib/server/api-route";
import { notShut } from "@/lib/server/lobbies-shut";
import { whence } from "@/lib/server/letters-gate";
import { whoComes } from "@/lib/server/lobby-guest";
import { bodyOf, onceOf } from "@/lib/server/lobby-once";
import { atLobby, friendName, joinByLetters, makePrivate, mayComeIn, wantOf } from "@/lib/server/show-lobbies";

// A private lobby (docs/PLAN-lobbies.md; src/lib/server/show-lobbies.ts, "a private one"): friends' own, by its four letters, at gameyourshow.com/KSRM. No account needed, to make one or to come in.
//   GET ?letters=KSRM                                                 its door: { letters, kind, name, line, season, episode, host, who, of, door: open | full | aired, closes, yours, you }
//   POST { season, episode, kind, name?, face?, colour? }             make one, and you're in it: { lobby, letters, go, ... }
//   POST { letters, name?, face?, colour? }                           come in by them: { lobby, go, already, ... }
// `name`: what your friends know you by, for somebody with no account (none: the name we deal). 400 or 409 with { field: "name" }: another one. 404 why "none": nobody has those letters; 429 why "wait":
// too many wrong ones (`wait`, ms); 403 why "out": its host took them out. The rest, and `x-gys-once` for a phone with no account, as api/lobbies/join has it.
export const GET = apiRoute(async (req) => {
  const q = new URL(req.url).searchParams;
  const session = await auth.api.getSession({ headers: req.headers }).catch(() => null);
  return NextResponse.json(await atLobby(q.get("letters"), whence(req.headers), session?.user.id ?? null, onceOf(req)), { headers: { "Cache-Control": "private, no-store" } });
});

export const POST = apiRoute(async (req) => {
  await notShut();
  const body = await bodyOf<{ season: unknown; episode: unknown; kind: unknown; letters: unknown; once: unknown; name: unknown; face: unknown; colour: unknown; anyway: unknown }>(req);
  const from = whence(req.headers);
  const [asked, o] = [{ name: body.name, face: body.face, colour: body.colour }, { anyway: body.anyway === true }];
  const signedIn = !!(await auth.api.getSession({ headers: req.headers }).catch(() => null));
  const byLetters = body.letters !== undefined;
  // Everything that could say no first: nobody's given an account to be told it with.
  const want = byLetters ? null : await wantOf(body);
  if (!signedIn) await (byLetters ? mayComeIn(body.letters, from, asked) : friendName(asked.name));
  const { userId, cookies, made } = await whoComes(req, onceOf(req, body));
  const got = want ? await makePrivate(userId, want, asked, o) : await joinByLetters(userId, body.letters, from, asked, o);
  const res = NextResponse.json({ ...got, made });
  for (const c of cookies) res.headers.append("set-cookie", c);
  return res;
});
