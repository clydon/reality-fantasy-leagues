import fs from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";
import { UI_COOKIE } from "./src/new/routes";

// The two routes that embed text for research search (db/embeddings.js): research itself, which
// indexes what it found, and a side bet's suggested answer, which embeds the question.
const EMBEDDING_ROUTES = [
  "/api/admin/seasons/[id]/research",
  "/api/leagues/[leagueId]/episodes/[epId]/bets/[betId]/suggested-answer",
];

// The embedding model and its runtime (db/embeddings.js: about 36 MB) ship only with the routes that can run research or embed
// (EMBEDDING_ROUTES, the desk's, the admin's, the crons, a game's backstage, a league's research). Every other API route reaches
// db/embeddings.js through the code it shares (db.ts → desk.ts → bot-research.js → episode-research.js) without ever calling it,
// and its trace took the model too: every hub read shipped 45 MB, a slow cold start (the hub's speed pass, 2026-12-13). A route
// left out that did embed loses only research's best-effort search chunks (storeChunksForEpisode is caught where it's called).
const MODEL_FILES = ["./.models/**/*", "./node_modules/@huggingface/**/*", "./node_modules/onnxruntime-node/**/*", "./node_modules/onnxruntime-common/**/*"];
const EMBEDS = /^\/api\/(admin|desk|cron)\/|^\/api\/seasons\/\[seasonId\]\/backstage(\/|$)|^\/api\/leagues\/.*\/(research|suggested-answer)(\/|$)/;
function apiRoutes(dir = path.join(process.cwd(), "src/app/api"), at = "/api"): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? apiRoutes(path.join(dir, e.name), `${at}/${e.name}`) : /^route\.(ts|js)$/.test(e.name) ? [at] : []
  );
}
const NO_MODEL_ROUTES = apiRoutes().filter((r) => !EMBEDS.test(r) && !EMBEDDING_ROUTES.includes(r));

// Live previews (docs/PLAN-preview-release.md, step 6): their routes load the gameplay bench's runtime from disk at run time
// (src/lib/server/preview-live.ts and preview-definition.ts, createRequire), outside what the bundler sees, and the engine it plays
// (src/lib/game, some of it TypeScript compiled as it loads, by jiti). Shipped with those routes only.
// scripts/dev-test/preview-trace-check.js checks a build's trace holds everything a preview loads.
// The wall's route (src/lib/server/play-wall.ts) starts the same runtime in a process of its own.
const PREVIEW_ROUTES = ["/api/previews", "/api/preview-live", "/api/preview-live/make", "/api/preview-live/[id]", "/api/preview-live/sweep", "/api/desk/wall", "/api/seasons/[seasonId]/what-ifs"];
const PREVIEW_FILES = [
  "./tools/gameplay-bench/**/*.{cjs,js,json}",
  "./tools/ui-atlas/**/*.{cjs,js,json}",
  "./src/lib/**/*",
  "./tests/fixtures/gameplay-explorer/**/*",
  "./db/rulebooks.js",
  "./db/show-formats.js",
  "./scripts/dev-test/fixture-art.js",
  "./node_modules/jiti/**/*",
  "./node_modules/dotenv/**/*",
  // The live tier hashes its made-up people's password with `await import("better-auth/crypto")` (ESM, so the bundler doesn't follow
  // it): that entry and what it loads (scripts/dev-test/preview-trace-check.js follows ESM imports too). Step 16 found it missing.
  "./node_modules/better-auth/package.json",
  "./node_modules/better-auth/dist/**/*",
  "./node_modules/@better-auth/utils/**/*",
  "./node_modules/@noble/ciphers/**/*",
  "./node_modules/@noble/hashes/**/*",
  "./node_modules/jose/**/*",
];

// The processor a server build is for (scripts/server/build.sh: x64 for the small Oracle machine, arm64 for the Arm one): which of
// the ONNX runtime's Linux binaries ships with the embedding routes.
const ARCH = process.env.NEXT_TARGET_ARCH === "arm64" ? "arm64" : "x64";
const OTHER_ARCH = ARCH === "arm64" ? "x64" : "arm64";

// What makes a card (docs/PLAN-settle-once.md step 3f; src/lib/server/cards.ts): a hash of the code cards are made with, taken here so
// the build itself decides it (a release builds from the commit in scripts/server/build.sh's container). A deploy that only touches
// screens keeps every card. From the script's own folder, wherever the build runs; a file it needs missing fails the build. Under
// `next dev` it's taken once, when the server starts: after an edit to what makes a card, restart it before trusting a kept card.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- a plain CommonJS script, also run alone (node scripts/cards-engine.js)
const { engineHash } = require("./scripts/cards-engine.js");

/** Better Auth's session cookie, whichever name it has on http and https. */
const SESSIONS = ["better-auth.session_token", "__Secure-better-auth.session_token"];

const nextConfig: NextConfig = {
  // An address that isn't one of ours is a page by itself (app/global-not-found.tsx), never inside the layout and the old design's frame.
  experimental: { globalNotFound: true },
  env: { CARDS_ENGINE: engineHash() },
  // A server build (NEXT_OUTPUT=standalone, scripts/server/build.sh) is one folder with its own server.js and only the node_modules
  // its routes use, copied to the Oracle machine as it is (docs/HOSTING.md, "Oracle"). Vercel's builds leave it unset.
  ...(process.env.NEXT_OUTPUT === "standalone" ? { output: "standalone" as const } : {}),
  // A second dev server from this folder (another port, another local database: a real-data story's shoot, beside the dev server
  // already on :3000) needs its own build folder, since next dev locks its folder: NEXT_DIST_DIR=.next-real. Unset, it's .next.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Metadata goes in <head>, never streamed into <body>. The root layout reads cookies (the landing
  // page decides signed in or out on the server), which made every page dynamic and its metadata
  // streamed into a hidden <div>; hydration then sometimes raced it and failed. Our metadata is
  // static, so streaming bought nothing. (Crawlers always got it in <head> anyway.)
  htmlLimitedBots: /.*/,
  // Ship the embedding model (fetched into .models/ at build) and the ONNX runtime's Linux binary
  // with the routes that use them, so they read from disk instead of downloading on a cold start.
  outputFileTracingIncludes: Object.fromEntries([
    ...EMBEDDING_ROUTES.map((route) => [
      route.replace(/[[\]]/g, "\\$&"),
      ["./.models/**/*", `./node_modules/onnxruntime-node/bin/napi-v3/linux/${ARCH}/**/*`],
    ]),
    ...PREVIEW_ROUTES.map((route) => [route.replace(/[[\]]/g, "\\$&"), PREVIEW_FILES]),
  ]),
  // onnxruntime-node ships binaries for every OS (~200MB), and onnxruntime-web isn't loaded on a
  // server at all. Without these, a traced function can pass the deploy size limit.
  outputFileTracingExcludes: {
    "/*": [
      "./node_modules/onnxruntime-node/bin/napi-v3/darwin/**/*",
      "./node_modules/onnxruntime-node/bin/napi-v3/win32/**/*",
      `./node_modules/onnxruntime-node/bin/napi-v3/linux/${OTHER_ARCH}/**/*`,
      "./node_modules/onnxruntime-web/**/*",
    ],
    // Every API route that never embeds leaves the model out (NO_MODEL_ROUTES, above).
    ...Object.fromEntries(NO_MODEL_ROUTES.map((route) => [route.replace(/[[\]]/g, "\\$&"), MODEL_FILES])),
    // A preview never embeds text (db/embeddings.js imports the model's runtime only when it does), so its routes leave it out:
    // about 90 MB each.
    ...Object.fromEntries(
      PREVIEW_ROUTES.map((route) => [
        route.replace(/[[\]]/g, "\\$&"),
        ["./node_modules/onnxruntime-node/**/*", "./node_modules/onnxruntime-common/**/*", "./node_modules/@huggingface/**/*", "./.models/**/*"],
      ])
    ),
  },
  // The full-site design mock, served as static files outside the app shell (public/mock/, built by
  // scripts/dev-test/publish-site-mock.js). /mock/hub is the older link people already have.
  // An account on the new design opens on /home (docs/PLAN-new-design.md step 0c): signed in (a session cookie,
  // whichever name it has on http and https) and this device's copy of the choice (src/lib/server/ui-choice.ts).
  // Here rather than in the page, so it's answered before anything renders; /home checks the session itself. A
  // device without the cookie yet gets there through AuthGate, which asks /api/me (and that sets the cookie).
  async redirects() {
    // The old design's page for asking: sign-in's own sheet asks now.
    const forgot = { source: "/forgot-password", destination: "/signin?forgot=1", permanent: false };
    const home = SESSIONS.map((session) => ({
      source: "/",
      has: [
        { type: "cookie" as const, key: UI_COOKIE, value: "new" },
        { type: "cookie" as const, key: session },
      ],
      destination: "/home",
      permanent: false,
    }));
    return [forgot, ...home];
  },
  async rewrites() {
    return {
      // Nobody's signed in: the front page (src/lib/server/front.ts), at gameyourshow.com itself. A session that has run out still has its
      // cookie: the app finds out and sends them there (AuthGate).
      beforeFiles: [{ source: "/", missing: SESSIONS.map((key) => ({ type: "cookie" as const, key })), destination: "/welcome" }],
      afterFiles: [
        { source: "/mock", destination: "/mock/site/index.html" },
        { source: "/mock/hub", destination: "/mock/site/index.html" },
      ],
    };
  },
  // The service worker must never be served from a cache: browsers only pick up a new sw.js when
  // they can fetch it fresh, so a cached copy would pin every installed phone to an old worker.
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
      // Everyone's faces (release 1.3: src/lib/faces.ts faceSrc): a versioned folder, so a phone keeps each drawing for good and a
      // face never waits on it twice. A new set is a new folder.
      {
        source: "/art/faces/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
