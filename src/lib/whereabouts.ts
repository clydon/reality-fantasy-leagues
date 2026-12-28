// Roughly where somebody is and what they're on, in words, for the site's admins (server/whereabouts.ts keeps it and says who sees it). Pure: tests/whereabouts.test.js.

export interface Place {
  town: string | null;
  region: string | null;
  /** Two letters. */
  country: string | null;
}
export interface About extends Place {
  at: string;
  locale: string | null;
  /** "Android phone · Chrome". */
  device: string | null;
  app: boolean;
  tz: string | null;
  /** The site their first page was opened from; "": none was said; null: from before anybody asked. */
  cameFrom: string | null;
}

/** Said in full by its name; the country everybody here's in goes without saying. */
const HOME = "US";
const named = (type: "region" | "language", code: string): string | null => {
  try {
    return new Intl.DisplayNames(["en"], { type, fallback: "none", ...(type === "language" && { languageDisplay: "standard" }) }).of(code) ?? null;
  } catch {
    return null;
  }
};
export const countrySaid = (code: string | null) => (code ? named("region", code) : null);

/** "Columbus, Ohio"; "Toronto, Ontario, Canada"; "Singapore". Null: nobody knows. */
export function placeSaid(p: Place): string | null {
  const parts = [p.town, p.region, p.country === HOME && (p.town || p.region) ? null : countrySaid(p.country)].filter((x): x is string => !!x);
  // (A city that's its own region, or its own country, once.)
  return parts.filter((x, i) => parts.indexOf(x) === i).join(", ") || null;
}
/** The one word for it: "Ohio", "Ontario", "Singapore". */
export const areaSaid = (p: Pick<Place, "region" | "country">): string | null => p.region || countrySaid(p.country);

/** "English (United States)". */
export const localeSaid = (locale: string | null) => (locale ? named("language", locale) : null);

/** "Eastern Time". */
export function zoneSaid(tz: string | null): string | null {
  if (!tz) return null;
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "longGeneric" }).formatToParts(new Date()).find((p) => p.type === "timeZoneName")?.value ?? null;
  } catch {
    return null;
  }
}

/** "Android phone, in the installed app"; "Windows computer, in Chrome". */
export function deviceSaid(device: string | null, app: boolean): string | null {
  if (!device) return null;
  const [kind, browser] = device.split(" · ");
  return `${kind}${app ? ", in the installed app" : browser ? `, in ${browser}` : ""}`;
}

/** "Columbus, Ohio, on an Android phone": both in a line, or whichever there is. Null: neither. */
export function aboutSaid(a: Pick<About, "town" | "region" | "country" | "device"> | null): string | null {
  if (!a) return null;
  const kind = a.device && a.device !== "A device" ? a.device.split(" · ")[0] : null;
  const on = kind && `${/^[AEIOUi]/.test(kind) ? "an" : "a"} ${kind}`;
  const place = placeSaid(a);
  return place ? `${place}${on ? `, on ${on}` : ""}` : on ? `On ${on}` : null;
}

const SEARCH: [RegExp, string][] = [
  [/^google\.[a-z.]{2,6}$|^com\.google\.android\.googlequicksearchbox$/, "Google"],
  [/^bing\.com$/, "Bing"],
  [/^duckduckgo\.com$/, "DuckDuckGo"],
  [/(^|\.)search\.yahoo\.com$/, "Yahoo"],
  [/^search\.brave\.com$/, "Brave"],
  [/^ecosia\.org$/, "Ecosia"],
];
const SITES: [RegExp, string][] = [
  [/(^|\.)facebook\.com$|^fb\.(me|com)$|^com\.facebook\./, "Facebook"],
  [/(^|\.)messenger\.com$/, "Messenger"],
  [/(^|\.)instagram\.com$|^com\.instagram\./, "Instagram"],
  [/(^|\.)reddit\.com$|^com\.reddit\./, "Reddit"],
  [/^t\.co$|(^|\.)(x|twitter)\.com$|^com\.twitter\./, "X"],
  [/(^|\.)tiktok\.com$/, "TikTok"],
  [/(^|\.)youtube\.com$|^com\.google\.android\.youtube$/, "YouTube"],
  [/(^|\.)discord(app)?\.com$|^com\.discord$/, "Discord"],
  [/^chatgpt\.com$|^chat\.openai\.com$/, "ChatGPT"],
  [/^(mail\.google\.com|com\.google\.android\.gm)$/, "Gmail"],
  [/(^|\.)linkedin\.com$|^lnkd\.in$/, "LinkedIn"],
];
/** "From a Google search", "From Reddit", "From example.com"; for none said, what's honest. Null: nobody asked. */
export function fromSaid(site: string | null): string | null {
  if (site === null) return null;
  if (!site) return "Typed it in, or an app";
  const search = SEARCH.find(([is]) => is.test(site))?.[1];
  return search ? `From a ${search} search` : `From ${SITES.find(([is]) => is.test(site))?.[1] ?? site}`;
}
/** The same as one of a list: "Google search", "Reddit". */
export const fromName = (site: string) => (fromSaid(site) ?? "").replace(/^From (a )?/, "");
