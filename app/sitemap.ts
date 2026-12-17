import type { MetadataRoute } from "next";

const SITE = "https://gainwright.ai";

/** The public pages. The demo has its own address and is not listed here. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE}/claude`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE}/crm`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE}/training`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE}/book`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE}/privacy`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE}/terms`, changeFrequency: "yearly", priority: 0.2 },
  ];
}
