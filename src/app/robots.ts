import type { MetadataRoute } from "next";

// Nearly everything past the front door requires a session -- a crawler can't get past signing in
// anyway, but disallowing these explicitly stops it burning crawl budget on pages that would
// otherwise all show up as the same sign-in screen.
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
