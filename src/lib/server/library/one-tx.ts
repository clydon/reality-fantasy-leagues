import { AsyncLocalStorage } from "node:async_hooks";
import type { PoolClient } from "pg";
import { pool } from "../pool";

// Everything inside in one transaction, however many of the app's own functions it goes through (docs/PLAN-show-library.md). An import is
// made by the same code Make it a game, the desk's Send and the bot's answers use, and each of those takes a client from the pool and
// commits by itself. Inside `inOneTx` the pool hands them the one client instead: a BEGIN of theirs is a savepoint, a COMMIT lets it go, a
// ROLLBACK goes back to it. So a file goes in whole or not at all, and a try is the real thing taken back at the end.
//
// The pool is only wrapped once something here is first called, and only for what runs under it: every other request's queries go straight
// through. Work set for after the answer (after()) keeps this context, so once the transaction is over it gets the real pool.

interface Held {
  client: PoolClient;
  over: boolean;
  saves: number;
  /** The query before: one client answers one at a time, however many are asked at once. */
  last: Promise<unknown>;
  /** What only happens if this is kept: telling somebody. */
  kept: (() => void)[];
}
const held = new AsyncLocalStorage<Held>();
const now = () => {
  const h = held.getStore();
  return h && !h.over ? h : null;
};

function ask(h: Held, a: unknown[]): Promise<unknown> {
  const out = h.last.then(() => (h.client.query as (...x: unknown[]) => Promise<unknown>).apply(h.client, a));
  h.last = out.catch(() => undefined);
  return out;
}

let wrapped = false;
function wrap() {
  if (wrapped) return;
  wrapped = true;
  const query = pool.query.bind(pool) as (...a: unknown[]) => unknown;
  const connect = pool.connect.bind(pool) as (...a: unknown[]) => unknown;
  pool.query = ((...a: unknown[]) => {
    const h = now();
    return h ? ask(h, a) : query(...a);
  }) as typeof pool.query;
  // (pg's own pool.query takes a client by callback: that one's never ours.)
  pool.connect = ((...a: unknown[]) => {
    const h = now();
    return h && !a.length ? Promise.resolve(inner(h)) : connect(...a);
  }) as typeof pool.connect;
}

/** The held client as a function that takes one of its own sees it. */
function inner(h: Held): PoolClient {
  const mine: string[] = [];
  const query = async (...a: unknown[]) => {
    const sql = typeof a[0] === "string" ? a[0].trim().replace(/;$/, "").toUpperCase() : "";
    if (sql === "BEGIN") {
      mine.push(`inner_${++h.saves}`);
      return ask(h, [`SAVEPOINT ${mine[mine.length - 1]}`]);
    }
    if (sql === "COMMIT" || sql === "ROLLBACK") {
      const save = mine.pop();
      if (!save) return ask(h, ["SELECT 1"]);
      if (sql === "ROLLBACK") await ask(h, [`ROLLBACK TO SAVEPOINT ${save}`]);
      return ask(h, [`RELEASE SAVEPOINT ${save}`]);
    }
    return ask(h, a);
  };
  return { query, release: () => undefined } as unknown as PoolClient;
}

/** Somebody's told of something once it's really so: now, or when the transaction round it is kept, or never (a try). */
export function whenKept(f: () => void): void {
  const h = now();
  if (h) h.kept.push(f);
  else f();
}

/** `fn` in one transaction: kept when `keep` says so of what it answers, else taken back. A throw takes it back and is thrown on. */
export async function inOneTx<T>(fn: (db: PoolClient) => Promise<T>, keep: (out: T) => boolean): Promise<T> {
  if (now()) throw new Error("inOneTx: already in one");
  wrap();
  const client = await pool.connect();
  const h: Held = { client, over: false, saves: 0, last: Promise.resolve(), kept: [] };
  try {
    await client.query("BEGIN");
    const own = inner(h);
    const out = await held.run(h, () => fn(own));
    await h.last;
    const kept = keep(out);
    await client.query(kept ? "COMMIT" : "ROLLBACK");
    h.over = true;
    if (kept) for (const f of h.kept) f();
    return out;
  } catch (e) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw e;
  } finally {
    h.over = true;
    client.release();
  }
}
