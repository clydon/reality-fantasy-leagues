import { readFile } from "fs/promises";
import path from "path";

// What phones are told of keeping the app (docs/RELEASE-OFFLINE.md): whether to, and which release this is. KEPT_APP=off in the server's settings is the way back: every phone that asks, at its next
// page with a signal, lets go of what it has and is as it was before there was any of this (public/sw.js).

const dist = () => path.join(/* turbopackIgnore: true */ process.cwd(), process.env.NEXT_DIST_DIR || ".next", "BUILD_ID");
let release: Promise<string | null> | null = null;
/** This build's name; null for a development server's, which phones never keep. */
export const releaseName = (): Promise<string | null> => (release ??= readFile(/* turbopackIgnore: true */ dist(), "utf8").then((x) => x.trim().replace(/[^\w-]/g, "_") || null, () => null));

export const keptAppOn = () => (process.env.KEPT_APP ?? "").trim().toLowerCase() !== "off";
