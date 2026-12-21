import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// The portfolio is a one-page site, so "/" is the only public route.
// In-page anchors (#work, #services, #process, #contact) are not routes
// and are deliberately not listed here. The URL is written exactly as Next.js renders
// the canonical and og:url in layout.tsx (no trailing slash), so every signal agrees.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: SITE_URL,
      changeFrequency: "monthly",
      priority: 1,
    },
  ];
}
