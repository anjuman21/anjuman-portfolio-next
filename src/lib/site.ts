// Single source of truth for the site's identity, used by metadata, robots, sitemap and JSON-LD.
// Only verified facts belong here: no invented employers, awards, clients or results.

/** Confirmed production origin, no trailing slash. */
export const SITE_URL = "https://anjuman-portfolio-next.vercel.app";

export const SITE_NAME = "Anjuman Sharear";

export const SITE_TITLE = "Anjuman Sharear — SaaS Dashboard & UI/UX Designer";

export const SITE_DESCRIPTION =
  "Anjuman Sharear is a UI/UX designer in Dhaka, Bangladesh, specializing in SaaS dashboards, B2B product interfaces, and scalable design systems.";

export const PERSON = {
  name: "Anjuman Sharear",
  jobTitle: "UI/UX Designer",
  email: "sharearanjuman1@gmail.com",
  /** Existing portrait shown in the hero card. */
  image: "/figma/hero/photo-anjuman.png",
  locality: "Dhaka",
  /** ISO 3166-1 alpha-2 for Bangladesh. */
  country: "BD",
  knowsAbout: [
    "Design systems",
    "SaaS dashboards",
    "B2B product design",
    "UI/UX design",
    "Mobile application design",
  ],
  sameAs: [
    "https://www.linkedin.com/in/anjuman-sharear/",
    "https://www.behance.net/anjumansharear",
    "https://dribbble.com/Anjumansharear",
  ],
} as const;

const PERSON_ID = `${SITE_URL}/#person`;
const WEBSITE_ID = `${SITE_URL}/#website`;

/**
 * Schema.org graph for the root layout: one Person (the site's subject) and one WebSite
 * (gives search engines the site name), linked by @id so the Person is defined once.
 */
export const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Person",
      "@id": PERSON_ID,
      name: PERSON.name,
      jobTitle: PERSON.jobTitle,
      description: SITE_DESCRIPTION,
      url: SITE_URL,
      image: `${SITE_URL}${PERSON.image}`,
      email: `mailto:${PERSON.email}`,
      address: {
        "@type": "PostalAddress",
        addressLocality: PERSON.locality,
        addressCountry: PERSON.country,
      },
      knowsAbout: PERSON.knowsAbout,
      sameAs: PERSON.sameAs,
    },
    {
      "@type": "WebSite",
      "@id": WEBSITE_ID,
      name: SITE_NAME,
      url: SITE_URL,
      description: SITE_DESCRIPTION,
      inLanguage: "en",
      publisher: { "@id": PERSON_ID },
      about: { "@id": PERSON_ID },
    },
  ],
};

/**
 * Serialises JSON-LD for an inline <script>. Escaping "<" stops any value from closing the
 * script tag early (e.g. a stray "</script>"), which is the XSS-safe pattern Next.js recommends.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
