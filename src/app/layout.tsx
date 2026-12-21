import type { Metadata } from "next";
import { Mona_Sans } from "next/font/google";
import { GoogleTagManager } from "@next/third-parties/google";
import { Analytics } from "@vercel/analytics/next";
import { SiteLoader, SmoothScroll } from "@/components/motion";
import { LOADER_BOOT_SCRIPT } from "@/components/motion/loaderBoot";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL, STRUCTURED_DATA, serializeJsonLd } from "@/lib/site";
import "../styles/tokens.css";
import "./globals.css";

// Variable font: weights 200–900, normal + italic (Accent Italic styles use Light Italic).
const monaSans = Mona_Sans({
  variable: "--font-mona-sans",
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
});

// No og:image / twitter:image yet: there is no 1200×630 preview asset in /public, and the
// square portrait would crop badly in large cards. Add one here once it is designed.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the boot script sets data-loading on <html> before React hydrates.
    <html lang="en" data-theme="light" className={monaSans.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LOADER_BOOT_SCRIPT }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(STRUCTURED_DATA) }} />
      </head>
      <GoogleTagManager gtmId="GTM-NM4VDPTN" />
      <body>
        <SiteLoader />
        <SmoothScroll />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
