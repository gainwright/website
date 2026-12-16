import type { MetadataRoute } from "next";

/**
 * Search engines may read the public pages. The pages sent to one person (/show, /proposal, /for)
 * are not listed here on purpose: they answer with a noindex header, and a crawler has to be allowed
 * to fetch a page to see that header.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/"] },
    sitemap: "https://gainwright.ai/sitemap.xml",
  };
}
