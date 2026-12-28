"use client";

import { KEPT_GROUPS_MOST, type KeptRead } from "@/lib/kept-pages";

// Where a show's pages are kept on this phone (kept-reads.tsx): IndexedDB, a row a read, each written alone when it changes. Not
// localStorage: a season's pages are about 0.4 MB (docs/PLAN-speed.md), its 5 MB is the whole site's (half that many characters on an
// iPhone), and every write there is one long string made and stored while the phone waits. Every call answers quietly with nothing when
// the phone has no store (a private window, storage off or full).

const NAME = "gys-kept";
const READS = "reads";
/** When each show was last kept, so letting the oldest go never reads the pages themselves. */
const GROUPS = "groups";
const idOf = (r: Pick<KeptRead, "group" | "key">) => `${r.group}|${JSON.stringify(r.key)}`;

let opening: Promise<IDBDatabase | null> | null = null;
function open(): Promise<IDBDatabase | null> {
  opening ??= new Promise((resolve) => {
    try {
      const req = indexedDB.open(NAME, 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore(READS).createIndex("group", "group");
        req.result.createObjectStore(GROUPS);
      };
      req.onsuccess = () => {
        const db = req.result;
        const letGo = () => {
          db.close();
          opening = null;
        };
        // Another tab on a later version, or the browser taking it back: let go, and open again at the next ask.
        db.onversionchange = letGo;
        db.onclose = letGo;
        resolve(db);
      };
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return opening;
}

async function run<T>(mode: IDBTransactionMode, fn: (reads: IDBObjectStore, groups: IDBObjectStore) => IDBRequest<T> | void): Promise<T | null> {
  const db = await open();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction([READS, GROUPS], mode);
      const req = fn(tx.objectStore(READS), tx.objectStore(GROUPS));
      tx.oncomplete = () => resolve(req ? req.result : null);
      tx.onerror = tx.onabort = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function dropGroup(reads: IDBObjectStore, groups: IDBObjectStore, group: string) {
  groups.delete(group);
  reads.index("group").getAllKeys(group).onsuccess = (e) => {
    for (const k of (e.target as IDBRequest<IDBValidKey[]>).result) reads.delete(k);
  };
}

/** Everything kept, or what's kept for the `most` shows and couches it was last kept for. */
export async function keptAll(most?: number): Promise<KeptRead[]> {
  if (!most) return (await run<KeptRead[]>("readonly", (reads) => reads.getAll())) ?? [];
  const out: KeptRead[] = [];
  await run("readonly", (reads, groups) => {
    const at = groups.getAll();
    groups.getAllKeys().onsuccess = (e) => {
      const all = (e.target as IDBRequest<IDBValidKey[]>).result.map((g, i) => [g, Number(at.result[i])] as const);
      for (const [g] of all.sort((a, b) => b[1] - a[1]).slice(0, most)) reads.index("group").getAll(g).onsuccess = (r) => void out.push(...(r.target as IDBRequest<KeptRead[]>).result);
    };
  });
  return out;
}

/** What's kept for one show, with the couches' own (the Games tab waits for their games). */
export async function keptOf(group: string): Promise<KeptRead[]> {
  const [show, couches] = await Promise.all([group, IDBKeyRange.bound("couch:", "couch:~")].map((of) => run<KeptRead[]>("readonly", (reads) => reads.index("group").getAll(of))));
  return [...(show ?? []), ...(couches ?? [])];
}

/** Keep one read, and let the oldest shows go past KEPT_GROUPS_MOST. */
export const keepRead = (r: KeptRead): Promise<unknown> =>
  run("readwrite", (reads, groups) => {
    reads.put(r, idOf(r));
    groups.put(r.at, r.group);
    const at = groups.getAll();
    groups.getAllKeys().onsuccess = (e) => {
      const all = (e.target as IDBRequest<IDBValidKey[]>).result.map((g, i) => [String(g), Number(at.result[i])] as const);
      for (const [g] of all.sort((a, b) => b[1] - a[1]).slice(KEPT_GROUPS_MOST)) dropGroup(reads, groups, g);
    };
  });

/** Forget one show's pages, or everything (signing out, another person, something hidden again). */
export const forgetReads = (group?: string): Promise<unknown> =>
  run("readwrite", (reads, groups) => {
    if (group) return dropGroup(reads, groups, group);
    reads.clear();
    groups.clear();
  });
