import { bare, codeOk, hateful } from "../../../rooms/src/filter";
import { LETTERS } from "../../../rooms/src/protocol";
import { FIRST, isLobbys, LOBBYS } from "@/lib/letters";

// What keeps the four letters from being tried till they work, and the talk from being filled (docs/design-round/one-room-shape.md, step 3). Counted in this
// process and nowhere else: production is one, and nobody's address is written down. Pure but for the clock; tests/letters.test.js.

/** New ones, about 23,000 there are: never three the same, nor anything somebody would read into them. `random`: 0 to 1. */
export function newLetters(random: () => number): string {
  const one = (of: string) => of[Math.floor(random() * of.length)];
  for (;;) {
    const rest = one(LETTERS) + one(LETTERS) + one(LETTERS);
    // The party's own list, asked of the three with a plain letter before them.
    if (codeOk(`T${rest}`) && codeOk(`J${rest}`)) return one(FIRST) + rest;
  }
}
/** How many there are to guess among, for the sums at the door below. */
export const HOW_MANY = FIRST.length * LETTERS.length ** 3;

/** Four with an S or a V in them that somebody would read a word into, with no vowel to stop them: a V's a U, a Q an O or a G, a Z an S. By every one there is, read through (2026-12-28). */
const READS = new RegExp(
  [
    "SHT|SHZ|SCM|SCVM|SPNK|SPRM|SPZ|SPC|SPK|SPQ|SLV|SLT|SLG|SMN|STD|STF[UV]|SV?CK|SVC|SVK|S[NX]?X|SX|XS|SS|SQDM|SNGR|SWNG",
    "PNS|PSS|PVS|PDF|PDS|PRN|PRV|PMP|FKS|FQ[KRST]|F[KV]?CK?S|F[KQV]+[CKN]|FCV|FG[TSZ]|FVG|CVN|CVM|CNT|KNT|KVNT|QVNT|CCK|CQ[CKNQ]|KQC|CKS|CLT|DV?[CK]KS?|DVK|DKS|DLD|TTS|TTZ|TWT|TRD|TRN|TRSH|TVRD|BTC|BSTD|BST|BNR|BVT|BVM|BLK|BLW|BNG",
    "NGR|NGG|N[GZ]S|NZ|NGQ|GQK|GVK|KYK|KKS|SKK|KKK|KLN|HTLR?|HTL|HNG|HMS|HRS|WHR|WNK|WPS|CHNK|JVW|JWS|JZZ|JPS|JGS|KFR|KFS|RP[DST]|RTD|RTRD|MLST|MNG|NCST|LSB|LZB|LBS|DYK|DGS|DWS|VGN|VRGN|VLV|GSC|GZS|KLS|KLV|MRD|HRM|DV[DS]|DTH|DDS|BMB|SVD|SDM",
  ].join("|")
);
/** New ones for a private lobby, about 47,000 there are: never three the same, nor anything somebody would read into them. */
export function newLobbyLetters(random: () => number): string {
  for (;;) {
    const c = Array.from({ length: 4 }, () => LOBBYS[Math.floor(random() * LOBBYS.length)]).join("");
    if (isLobbys(c) && !READS.test(c) && !bare(c) && ![...c].some((x) => c.split(x).length > 3) && !hateful(c, { name: true })) return c;
  }
}

/** Where a request comes from, for counting its tries: Caddy says so, and never takes it from the caller. An IPv6 address by its home's half of it. */
export function whence(headers: Headers): string {
  const ip = (headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "?";
  return ip.includes(":") && !ip.startsWith("::ffff:") ? ip.split(":").slice(0, 4).join(":") : ip;
}

/** Most addresses remembered at once: the oldest goes. */
const MOST = 20_000;
const HOUR = 3_600_000;

/** Tries at the door: five wrong inside ten minutes and that address waits a minute, then two, then four, to an hour. About forty in a whole game. */
export class Door {
  private readonly at = new Map<string, { wrong: number[]; waits: number; until: number }>();
  /** How long it has to wait yet (ms). */
  wait(who: string, now = Date.now()): number {
    return Math.max(0, (this.at.get(who)?.until ?? 0) - now);
  }
  /** Letters nobody has, tried: how long it waits now. */
  wrong(who: string, now = Date.now()): number {
    const had = this.at.get(who);
    // An hour with nothing wrong and it's a stranger again.
    const x = had && now - Math.max(had.until, had.wrong.at(-1) ?? 0) < HOUR ? had : { wrong: [], waits: 0, until: 0 };
    x.wrong = [...x.wrong.filter((t) => now - t < 600_000), now];
    if (x.wrong.length >= 5) [x.wrong, x.until, x.waits] = [[], now + Math.min(HOUR, 60_000 * 2 ** x.waits), x.waits + 1];
    this.at.delete(who);
    this.at.set(who, x);
    if (this.at.size > MOST) this.at.delete(this.at.keys().next().value!);
    return this.wait(who, now);
  }
}

/** One that's been asked for and never said to be made (its request failed) is given back after this. */
const TAKEN_MS = 60_000;
/**
 * Accounts made at the door: so many an hour from one address (or in `per` ms). Counted as it's ASKED for (`take`), or sixty at the same moment are all told yes before the first is made; then `keep` as it's
 * made, or `back` where it wasn't. `may` and `one` are for what's done as it's asked.
 */
export class Made {
  private readonly at = new Map<string, { t: number; sure: boolean }[]>();
  constructor(private readonly most: number, private readonly per = HOUR) {}
  private had(who: string, now: number) {
    return (this.at.get(who) ?? []).filter((x) => now - x.t < (x.sure ? this.per : Math.min(this.per, TAKEN_MS)));
  }
  private put(who: string, all: { t: number; sure: boolean }[]): void {
    this.at.delete(who);
    if (all.length) this.at.set(who, all);
    if (this.at.size > MOST) this.at.delete(this.at.keys().next().value!);
  }
  may(who: string, now = Date.now()): boolean {
    return this.had(who, now).length < this.most;
  }
  one(who: string, now = Date.now()): void {
    this.put(who, [...this.had(who, now), { t: now, sure: true }]);
  }
  /** One of them, if there's one left: whether there was. */
  take(who: string, now = Date.now()): boolean {
    if (!this.may(who, now)) return false;
    this.put(who, [...this.had(who, now), { t: now, sure: false }]);
    return true;
  }
  /** It's made: the one that was taken counts for as long as any does. (None taken: it's one all the same.) */
  keep(who: string, now = Date.now()): void {
    const all = this.had(who, now);
    const x = all.find((y) => !y.sure);
    this.put(who, x ? all.map((y) => (y === x ? { ...y, sure: true } : y)) : [...all, { t: now, sure: true }]);
  }
  /** It wasn't. */
  back(who: string, now = Date.now()): void {
    const all = this.had(who, now);
    const i = all.findLastIndex((y) => !y.sure);
    if (i >= 0) this.put(who, all.filter((_, j) => j !== i));
  }
}

const EVERY = 5_000;
const LONGEST = 120_000;
/** Somebody who came by the letters, typing: a line every five seconds, and once they've said three with nobody answering, twice as long each time after,
 *  to two minutes. The same thing said twice running isn't said again. */
export class Talk {
  /** By the night, then by who's typing in it. */
  private readonly at = new Map<string, Map<string, { last: number; run: number; text: string }>>();
  /** Whether they may say it now: how long till they can (ms), or that they've just said it. */
  may(night: string, who: string, text: string, now = Date.now()): { wait: number } | { again: true } | null {
    const x = this.at.get(night)?.get(who);
    if (!x) return null;
    if (x.text === text.toLowerCase()) return { again: true };
    const wait = x.last + (x.run < 3 ? EVERY : Math.min(LONGEST, EVERY * 2 ** (x.run - 2))) - now;
    return wait > 0 ? { wait } : null;
  }
  /** A line's in: anybody else's run is over, since they've been answered. */
  said(night: string, who: string, text: string, now = Date.now()): void {
    const there = this.at.get(night) ?? new Map<string, { last: number; run: number; text: string }>();
    for (const [other, x] of there) if (other !== who) [x.run, x.text] = [0, ""];
    there.set(who, { last: now, run: (there.get(who)?.run ?? 0) + 1, text: text.toLowerCase() });
    this.at.delete(night);
    this.at.set(night, there);
    if (this.at.size > 2_000) this.at.delete(this.at.keys().next().value!);
  }
}
