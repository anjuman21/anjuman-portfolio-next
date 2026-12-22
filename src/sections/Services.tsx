"use client";

import Image from "next/image";
import { useState } from "react";
import { SectionHeading, Text } from "@/components/ui";
import { DURATION, Reveal, Stagger } from "@/components/motion";
import styles from "./Services.module.css";

// Desktop — Figma: "Services · List (hover: Dashboards)" (235:3773)
// Tablet and mobile — Figma: "Services · List + glowing preview" (176:2246 / 176:2434)

type Service = {
  title: string;
  description: string;
  /** Desktop row copy. */
  detail: string;
  tags: string;
  preview: { image: string; title: string; caption: string };
};

// Figma shows only the "Dashboards" row highlighted. The other rows' preview images reuse
// projects from elsewhere on the page — replace them if the final pairing differs.
const SERVICES: Service[] = [
  {
    title: "Design systems",
    description: "One token system, from Figma variables to code.",
    detail: "Tokens, components and light and dark modes, from Figma variables to code.",
    tags: "Figma variables · Tokens · Light + dark",
    preview: {
      image: "/figma/services/design-system.png",
      title: "Design systems",
      caption: "Component Library: semantic tokens mapped to primitives, in light and dark.",
    },
  },
  {
    title: "Dashboards",
    description: "Data-dense screens that still read calm.",
    detail: "Data-dense screens that still read calm.",
    tags: "GridZero · Zentra · Opsyra",
    preview: {
      image: "/figma/services/dashboards.png",
      title: "Dashboards",
      caption: "GridZero: AI finance, dense data that still reads calm.",
    },
  },
  {
    title: "Mobile apps",
    description: "Thumb-friendly flows for iOS and Android.",
    detail: "Clear flows for iOS and Android, from first sketch to final screens.",
    tags: "iOS · Android · Prototypes",
    preview: {
      image: "/figma/cards/flight-booking.png",
      title: "Mobile apps",
      caption: "Flight booking: an iOS app, from search to boarding pass.",
    },
  },
  {
    title: "Scroll stories",
    description: "Case studies that unfold as you scroll.",
    detail: "Pages that unfold as you scroll, with motion that serves the story.",
    tags: "GSAP · Next.js · Claude Code",
    preview: {
      image: "/figma/work/soulsound-case-study.png",
      title: "Scroll stories",
      caption: "SoulSound: a case study told one screen at a time.",
    },
  },
];

const pad = (n: number) => String(n).padStart(2, "0");

/** Desktop: full-width rows. The hovered row turns gold and shows its preview; the rest dim. */
function ServiceRows({ active, onActivate }: { active: number; onActivate: (index: number) => void }) {
  return (
    <div className={styles.desktop}>
      <Reveal className={styles.heading}>
        <div className={styles.headingTitle}>
          <Text variant="label" tone="brandOnInverse">
            05 · Services
          </Text>
          <h2 id="services-title" className={styles.flush}>
            <Text as="span" variant="display" tone="inverse" nowrap>
              What I do
            </Text>
          </h2>
        </div>
        <Text variant="bodyLg" tone="inverseSecondary" className={styles.intro}>
          I design products people can read at a glance: the systems behind them, the screens on top, and the pages that tell
          their story.
        </Text>
      </Reveal>

      <Stagger as="ul" className={styles.rows}>
        {SERVICES.map((s, i) => {
          const isActive = i === active;
          return (
            // Hover is decoration only: every row's text is always visible, so nothing depends on it.
            <li key={s.title} onPointerEnter={() => onActivate(i)}>
              <div className={`${styles.row} ${isActive ? styles.rowActive : ""}`}>
                <Text as="span" variant="label" tone={isActive ? "onBrandSecondary" : "inverseSecondary"} className={styles.fade}>
                  {pad(i + 1)}
                </Text>
                <div className={styles.rowName}>
                  <Text as="h3" variant="h2" tone={isActive ? "onBrand" : "inverse"} className={styles.fade}>
                    {s.title}
                  </Text>
                  <div className={styles.rowPreview}>
                    <Image src={s.preview.image} alt="" fill sizes="208px" />
                  </div>
                </div>
                <div className={styles.rowCopy}>
                  <Text tone={isActive ? "onBrand" : "inverseSecondary"} className={styles.fade}>
                    {s.detail}
                  </Text>
                  <Text variant="label" tone={isActive ? "onBrandSecondary" : "inverseSecondary"} className={styles.fade}>
                    {s.tags}
                  </Text>
                </div>
                <span className={styles.rowArrow} aria-hidden="true" />
              </div>
            </li>
          );
        })}
      </Stagger>
    </div>
  );
}

export function Services() {
  const [active, setActive] = useState(1);
  const service = SERVICES[active];

  return (
    <section id="services" className={styles.section} aria-labelledby="services-title">
      <div className={styles.art}>
        <Image src="/figma/services/background.png" alt="" fill sizes="(max-width: 1024px) 100vw, 1906px" className={styles.bg} />
      </div>
      <div className={styles.overlay} aria-hidden="true" />

      <ServiceRows active={active} onActivate={setActive} />

      <div className={styles.inner}>
        <Reveal>
          <SectionHeading
            eyebrow="Services"
            title="What I can help with"
            eyebrowTone="brandOnInverse"
            titleTone="inverse"
          />
        </Reveal>

        <div className={styles.body}>
          <Stagger as="ul" className={styles.list}>
            {SERVICES.map((s, i) => {
              const isActive = i === active;
              return (
                <li key={s.title}>
                  <button
                    type="button"
                    className={`${styles.item} ${isActive ? styles.itemActive : ""}`}
                    aria-pressed={isActive}
                    onClick={() => setActive(i)}
                    onPointerEnter={(e) => e.pointerType === "mouse" && setActive(i)}
                    onFocus={() => setActive(i)}
                  >
                    <Text as="span" variant="h3" tone={isActive ? "inverse" : "inverseSecondary"}>
                      {s.title}
                    </Text>
                    {isActive && (
                      <Text as="span" tone="inverseSecondary">
                        {s.description}
                      </Text>
                    )}
                  </button>
                </li>
              );
            })}
          </Stagger>

          <Reveal delay={0.15} className={styles.previewSlot}>
            <div className={styles.preview}>
              <div className={styles.previewImage}>
                <Reveal key={service.title} y={0} duration={DURATION.base} start="top bottom" className={styles.previewFade}>
                  <Image src={service.preview.image} alt="" fill sizes="(max-width: 1024px) 100vw, 780px" />
                </Reveal>
              </div>
              <div className={styles.previewText} aria-live="polite">
                <Text variant="h3" tone="inverse">
                  {service.preview.title}
                </Text>
                <Text tone="inverseSecondary">{service.preview.caption}</Text>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export default Services;
