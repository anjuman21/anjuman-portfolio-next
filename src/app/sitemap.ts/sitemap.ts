import type { MetadataRoute } from "next";

// Confirmed production origin. Keep in sync with robots.ts and layout.tsx.
const SITE_URL = "https://anjuman-portfolio-next.vercel.app";

// The portfolio is a one-page site, so "/" is the only public route.
// In-page anchors (#work, #services, #process, #contact) are not routes
// and are deliberately not listed here.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: `${SITE_URL}/`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 1,
    },
  ];
}
