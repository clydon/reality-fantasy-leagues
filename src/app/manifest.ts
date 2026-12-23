import type { MetadataRoute } from "next";

// Web app manifest, served at /manifest.webmanifest and linked automatically by Next.js. This is
// what makes the site installable ("Add to Home screen" / "Install app") on Android, and supplies the
// name, icon and colours iOS uses too (iOS additionally reads the apple-* tags in app/layout.tsx).
//
// Colours match globals.css: background_color is the splash-screen fill while the app boots and
// theme_color tints the Android status bar and task switcher. Both are the night ground, the icon's
// own field, so the splash is one dark screen with the mark on it.
//
// short_name is the full name: iOS cuts home-screen labels at about 12 characters ("Game Your S…"),
// and no shorter name has been chosen yet (PRODUCT.md, Brand Commitments).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Game Your Show",
    short_name: "Game Your Show",
    description: "Make a game of anything on TV: any show or sport, with friends or just you.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0b0e15",
    theme_color: "#0b0e15",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      // Padded to the central 80% safe zone so Android's circle/squircle crops never clip the stacked mark.
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Long-press the icon (Android; installed desktop apps): straight to Start a game (round e3y, BACKLOG 474).
    shortcuts: [{ name: "Start a game", short_name: "Start a game", url: "/home?start=1", icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] }],
  };
}
