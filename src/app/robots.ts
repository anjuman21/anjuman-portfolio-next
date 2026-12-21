import type { MetadataRoute } from "next";

// Confirmed production origin. Keep in sync with metadataBase in layout.tsx.
const SITE_URL = "https://anjuman-portfolio-next.vercel.app";

// Crawler policy: search engines and AI answer engines are explicitly allowed
// to crawl the whole site, and the canonical sitemap is advertised.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "Googlebot", allow: "/" },
      { userAgent: "Bingbot", allow: "/" },
      { userAgent: "OAI-SearchBot", allow: "/" },
      { userAgent: "GPTBot", allow: "/" },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
