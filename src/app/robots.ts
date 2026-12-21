import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Crawler policy: the whole site is public, and nothing (CSS, JS, images) is disallowed,
// so crawlers can render the page as visitors see it.
//
// Search and training are separate permissions:
// - OAI-SearchBot crawls for ChatGPT search results (discovery, linking back to this site).
// - GPTBot crawls content that may be used to train OpenAI models. Allowing it is the
//   owner's choice; set `disallow: "/"` on that rule to opt out of training without
//   affecting search.
// Allowing a crawler makes the site eligible to be crawled; it does not guarantee
// indexing, ranking or being recommended.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "Googlebot", allow: "/" },
      { userAgent: "Bingbot", allow: "/" },
      { userAgent: "OAI-SearchBot", allow: "/" },
      { userAgent: "GPTBot", allow: "/" },
      // Every other well-behaved crawler.
      { userAgent: "*", allow: "/" },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
