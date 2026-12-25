// What can't be a name here, or be typed (docs/PLAN-guests.md, "Who can type"): a list, read after the look-alike letters, the accents, the
// doubled letters and the spaces between are undone. No AI, which would cost by the message. A room whose filter doesn't answer as it should has
// no typing at all (works, room.ts). Slurs, sex, threats and the worst of the swearing; "damn, he dropped it" is a football night, and a
// name's held to more. The lists are kept encoded, since the repo's public: Buffer.from(<one>, "base64").toString() reads it.
import { LETTERS, NAME_MAX, TEXT_MAX } from "./protocol";

/** Refused wherever it's found inside a word. */
const ANYWHERE =
  "bmlnZ2VyIG5pZ2dhIG5pZ2xldCBmYWdnb3QgZmFnb3QgdHJhbm55IGtpa2UgY2hpbmsgZ29vayB3ZXRiYWNrIGJlYW5lciBqaWdhYm9vIHJhZ2hlYWQgdG93" +
  "ZWxoZWFkIGR5a2UgY3VudCBmdWNrIG1vdGhlcmYgd2hvcmUgcmFwaXN0IHJhcGluZyBibG93am9iIGhhbmRqb2IgY3Vtc2hvdCBwdXNzeSBwZW5pcyB2YWdp" +
  "bmEgZGlsZG8gaGVudGFpIHBlZG9waCBwYWVkbyBtb2xlc3QgbWFzdHVyYmF0IGplcmtvZmYgZWphY3VsYXQgY3JlYW1waWUgZGVlcHRocm9hdCBnYW5nYmFu" +
  "ZyBudXRzYWNrIGJhbGxzYWNrIGNvY2tzdWNrIGRpY2toZWFkIGJ1dHRmdWNrIGluY2VzdCBoaXRsZXIgaGVpbGggd2FuayBzaGVtYWxlIG1hcmljb24gcGVu" +
  "ZGVqbyBraWxseW91cnNlbGYgaGFuZ3lvdXJzZWxmIHJldGFyZGVk";
/** Only as a word of its own. */
const WHOLE =
  "ZmFnIGZhZ3MgY29vbiBjb29ucyBzcGljIHNwaWNzIHBha2kgZHlrZSBnb29rIGt5cyByYXBlIHJhcGVkIHJhcGVzIGN1bSBjdW1zIGNvY2sgY29ja3MgZGlj" +
  "ayBkaWNrcyB0aXQgdGl0cyB0aXR0aWVzIGJvb2IgYm9vYnMgbnVkZSBudWRlcyBuYWtlZCBob3JueSBtaWxmIGFuYWwgYW51cyBzZXggc2V4dCBzZW1lbiBj" +
  "bGl0IHR3YXQgcHJpY2sgYml0Y2ggYml0Y2hlcyBiaXRjaGluIGhvZSBob2VzIGhvbW8gdGFyZCBuaXAgbmlwcyBqYXAgamFwcyBraWtlIGhlaWwgcG9ybiBw" +
  "b3JubyBuZWdybyBzcXVhdyB0aG90IG5hemkgbmF6aXMga2trIHBlZG8gcmV0YXJkIHNsdXQgc2x1dHMgcHV0YSBqb3RvIGN1bnRzIG5zZnc=";
/** In a name only. */
const NAMES =
  "c2hpdCBjcmFwIHBpc3MgYXNzIGFzc2hvbGUgYXJzZSBiYXN0YXJkIGRhbW4gZGFtbml0IGRvdWNoZSB0dXJkIGZhcnQgcG9vcCBzYXRhbiBhZG1pbiBtb2Rl" +
  "cmF0b3Igc3VwcG9ydCBzdGFmZiBvZmZpY2lhbCBnYW1leW91cnNob3cgc3lzdGVtIGNvbXB1dGVyIHNleHkgc2hpdGhlYWQgYnVsbHNoaXQgZGlwc2hpdCBz" +
  "aGl0ZmFjZSBiYXRzaGl0IGhvcnNlc2hpdCBzaGl0YmFnIGphY2thc3MgZHVtYmFzcyBkdW1iYXJzZSBmYXRhc3MgZG91Y2hlYmFnIHBpc3NoZWFk";
/** Words with one of those inside them that are nobody's business. */
const FINE =
  "c2N1bnRob3JwZSByYWNjb29uIHJhY2Nvb25zIHR5Y29vbiB0eWNvb25zIGNvY29vbiBjb2Nvb25zIHN3YW5rIHN3YW5reSB3YW5rZWwgaGFuY29jayBwZWFj" +
  "b2NrIGNvY2t0YWlsIGNvY2t0YWlscyBkaWNrZW5zIGRpY2tzb24gZGlja2Vyc29uIGNoaW5rYXBpbiBkeWtzdHJhIGR5a2VzIGtsb25kaWtlIHZhbmR5a2Ug" +
  "dGhlcmFwaXN0IHRoZXJhcGlzdHM=";
/** Letters no room's given. */
const CODES =
  "RkNLIENOVCBOR1IgTkdHIEZHVCBGR0cgRkdaIEJUQ0ggRENLIENDSyBDUUsgUFJOIFJQRCBSUFIgUlBUIEtLSyBUV1QgV05LIENMVCBIVExSIEtMTCBEVEgg" +
  "Qk1CIFBERiBLWUsgRExEIEdURlggV1RGIExNRiBGUUsgUU5UIERRSyBEWEsgREdHIEhXUiBXSFIgR0ZZIE5aUiBKWlo=";

const read = (x: string) => atob(x).split(" ");
/** A letter once, however often it's typed, on both sides of the match. */
const once = (x: string) => x.replace(/(.)\1+/g, "$1");
const [anywhere, whole, names, fine] = [ANYWHERE, WHOLE, NAMES, FINE].map((x) => read(x).map(once));
const [WHOLES, NAMED, OKAY] = [new Set(whole), new Set(names), new Set(fine)];
const BAD_CODES = read(CODES);
/** Everyday words that are a listed one with a letter doubled: "cooon" isn't "con", but once() can't tell "as" from "ass". */
const PLAIN = new Set(["as", "con", "cons", "bob", "bobs", "fagot", "nip", "hel", "god", "pop", "pops"]);

/** Other alphabets' letters, and what stands in for one, by how they look. */
const LIKE: Record<string, string> = Object.fromEntries(
  Object.entries({
    a: "аαɑ@4∂ᴀ", b: "ьЬвβ8ʙ", c: "сϲς¢©ᴄ", d: "ԁđðᴅ", e: "еєε3€эᴇ", f: "ƒϝ", g: "ɡԍ9ɢ", h: "һнʜ", i: "іιї1!|¡ıɪи", j: "јϳᴊ", k: "кκᴋ", l: "ӏłʟ",
    m: "мᴍ", n: "пηɴ", o: "оοσ0øөᴏ", p: "рρᴘ", q: "ԛ", r: "гяʀ", s: "ѕ5$§ꜱ", t: "тτ7+†ᴛ", u: "υцμᴜ", v: "ѵνᴠ", w: "ѡωшщᴡ", x: "хχ×", y: "уγүʏ", z: "ᴢ", d2: "д", l2: "л",
  }).flatMap(([k, xs]) => [...xs].map((x) => [x, k[0]]))
);
/** As it reads: plain small letters, with whatever isn't one a space. */
export const plain = (x: string) =>
  [...x.normalize("NFKD").replace(/[̀-ͯ​-‏⁠﻿­]/g, "").toLowerCase()]
    .map((c) => LIKE[c] ?? c)
    .join("")
    .replace(/[^a-z]+/g, " ")
    .trim();
/** The same, with figures left as figures: "35" in a sentence isn't "es". */
const spoken = (x: string) => plain(x.replace(/(^|\s)[\d$.,:&+!-]+(?=\s|$)/g, " "));

/** The words in it, and any run of single letters as the word they spell. */
function wordsOf(x: string): string[] {
  const parts = spoken(x).split(" ").filter(Boolean);
  const out = [...parts];
  let run = "";
  for (const p of [...parts, "--"]) {
    if (p.length === 1) run += p;
    else {
      if (run.length > 2) out.push(run);
      run = "";
    }
  }
  return out;
}

function bad(word: string, name: boolean): boolean {
  if (PLAIN.has(word)) return false;
  const w = once(word);
  const of = w.replace(/s$/, "");
  if (OKAY.has(w) || OKAY.has(of)) return false;
  return WHOLES.has(w) || (name && NAMED.has(w)) || anywhere.some((b) => w.includes(b));
}
/** "f*ck": a mark standing for any one letter. */
const starred = (x: string) =>
  x
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/^[^a-z*#_]+|[^a-z*#_]+$/g, ""))
    .some((w) => /^[a-z]+[*#_]+[a-z]+$/.test(w) && [...anywhere, ...whole].some((b) => b.length > 3 && new RegExp(`^${w.replace(/[*#_]/g, ".")}$`).test(b)));
const foul = (x: string, name = false): boolean =>
  wordsOf(x).some((w) => bad(w, name)) ||
  // Two words that are one threat.
  /(kil|hang|shot) (yourself|urself|yrself)/.test(once(spoken(x))) ||
  starred(x) ||
  // Bits joined by marks ("f.u.c.k", "fa-g") are one word; a name is one, all of it.
  x.split(/\s+/).some((w) => /[a-z][._*#~-]+[a-z]/i.test(w) && bad(plain(w).replace(/ /g, ""), name)) ||
  (name && bad(plain(x).replace(/ /g, ""), true));

/** A number long enough to ring, however it's broken up, and one said as words. */
const DIGIT: Record<string, string> = { zero: "0", oh: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9" };
const longNumber = (x: string) =>
  /\d{7}/.test(
    x
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[a-z]+/g, (w) => DIGIT[w] ?? w)
      .replace(/[\s().+\-_/,*#]+/g, "")
  );
const ENDS = "com|net|org|io|gg|co|me|tv|app|ly|xyz|info|link|site|online|dev|us|uk";
const LINK = new RegExp(`://|www\\.|[a-z0-9-]+\\.(${ENDS})\\b|\\b[a-z0-9-]+ ?(\\(dot\\)|\\[dot\\]| dot ) ?(${ENDS})\\b|(^|\\s)@\\w|\\w@\\w|\\b(discord|telegram|whatsapp|snapchat|kik|onlyfans)\\b`, "i");
const link = (x: string) => LINK.test(x.normalize("NFKC"));

const tidy = (x: string, max: number) =>
  [...x.normalize("NFC").replace(/[\p{Cc}\p{Cf}\p{Co}]/gu, (c) => (c === "‍" ? c : " ")).replace(/\p{M}{3,}/gu, "").replace(/\s+/g, " ").trim()].slice(0, max).join("").trim();

/** A name as it'll be shown, or null for one that can't be. */
export function nameOf(raw: unknown): string | null {
  const x = tidy(typeof raw === "string" ? raw : "", NAME_MAX);
  if (!/[\p{L}\p{N}]/u.test(x) || foul(x, true) || link(x) || longNumber(x) || /[@<>/\\]/.test(x)) return null;
  return x;
}
/** What it comes to beside another name: "S a m", "Sаm" and "SAM" are Sam, and so's "Sarn" (rn is an m, vv a w, cl a d). */
export const alike = (x: string) => once(plain(x).replace(/ /g, "").replace(/rn/g, "m").replace(/vv/g, "w").replace(/cl/g, "d").replace(/i/g, "l")) || x.trim().toLowerCase();
/** What somebody typed, as it goes, or why it can't. */
export function textOf(raw: unknown): { text: string } | { why: "word" | "link" } {
  // A letter held down is three of it: "aaaaaaaa" took three lines of everybody's phone.
  const text = tidy(typeof raw === "string" ? raw : "", TEXT_MAX).replace(/(.)\1{3,}/gu, "$1$1$1");
  if (!text || foul(text)) return { why: "word" };
  if (link(text) || longNumber(text)) return { why: "link" };
  return { text };
}
/** Whether it's doing its job: asked as each room wakes. */
export function works(): boolean {
  try {
    return nameOf("Priya") === "Priya" && nameOf("Hitler") === null && "why" in textOf("f u c k") && "why" in textOf("call me 555 010 4477") && "text" in textOf("Watch the left side");
  } catch {
    return false;
  }
}

/** Whether four letters can be a room's: never three the same, nor anything somebody would read into them. */
export const codeOk = (c: string) => c.length === 4 && [...c].every((x) => LETTERS.includes(x)) && ![...c].some((x) => c.split(x).length > 3) && !BAD_CODES.some((b) => c.includes(b));
export function codeFrom(random: () => number): string {
  for (;;) {
    const c = Array.from({ length: 4 }, () => LETTERS[Math.floor(random() * LETTERS.length)]).join("");
    if (codeOk(c)) return c;
  }
}
