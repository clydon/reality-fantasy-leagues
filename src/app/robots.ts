import type { MetadataRoute } from "next";

// Nearly everything past the front door requires a session -- a crawler can't get past signing in
// anyway, but disallowing these explicitly stops it burning crawl budget on pages that would
// otherwise all show up as the same sign-in screen.
// An address with somebody's code in it (/join/CODE, four letters, /b/CODE) isn't here on purpose: one that may not be asked for can still be listed, and the noindex it
// answers with is never read. scripts/dev-test/check-search.js asks for each.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/was/", "/home", "/games", "/show/", "/league/", "/settings", "/desk"],
    },
    sitemap: "https://www.gameyourshow.com/sitemap.xml",
  };
}
