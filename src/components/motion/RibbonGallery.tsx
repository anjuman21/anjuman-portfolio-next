"use client";

import { getImageProps } from "next/image";
import { useRef, type FocusEvent, type ReactNode } from "react";
import { gsap, ScrollTrigger, useGSAP, MOTION_OK, SCRUB } from "./config";
import { createRibbonRenderer, type RibbonRenderer } from "./ribbonRenderer";
import styles from "./RibbonGallery.module.css";

type RibbonGalleryProps<T> = {
  /** The two heading lines. They cross the screen in opposite directions. */
  lines: [ReactNode, ReactNode];
  /** Small line that stays in the middle, between the two. */
  kicker: ReactNode;
  headingId?: string;
  /** Image paths for the ribbon, in order. Decorative: every project belongs in items too. */
  ribbon: string[];
  /** Cards that land in the grid, three per row. */
  items: T[];
  getKey: (item: T, index: number) => string;
  renderItem: (item: T, index: number) => ReactNode;
  /** Stays at the bottom of the screen for the whole scene. */
  footer?: ReactNode;
  /** Scroll distance the scene stays pinned. */
  end?: string;
  /** The scene only plays when this matches. */
  media?: string;
  className?: string;
  itemClassName?: string;
};

const COLUMNS = 3;

/** The scene's timeline, in beats. Scroll drives it, so only the proportions matter. */
const BEATS = {
  /** Beats the heading has already travelled when the section reaches the top. */
  approach: 1.5,
  ribbon: { at: 0, duration: 6.6 },
  kickerOut: { at: 5.1, duration: 0.7 },
  /** Cards start one after another; the first leaves before the ribbon is gone. */
  grid: { at: 5.3, stagger: 0.5, duration: 2.2 },
  hold: 1,
} as const;

/** Beat at which the two heading lines pass each other, and how far they move per beat (stage widths). */
const CROSS_AT = 1.6;
const LINE_SPEED = 0.2;

/** Where the ribbon starts and ends, in degrees. Both are off-screen. */
const RIBBON_FROM = -130;
const RIBBON_TO = 500;

/** Lean of a card in flight, in degrees. It flattens as the card lands. */
const LEAN_X = 38;
const LEAN_Y = 24;

/**
 * Pinned scroll scene in three moves: two heading lines cross the screen, a bent ribbon of cards
 * winds around them, then the cards fly in one by one and settle into a grid.
 * Scrubbed both ways. Under reduced motion, or when `media` doesn't match, it is a static
 * heading and grid. Without WebGL2 the scene plays without the ribbon.
 */
export function RibbonGallery<T>({
  lines,
  kicker,
  headingId,
  ribbon,
  items,
  getKey,
  renderItem,
  footer,
  end = "+=450%",
  media = "(min-width: 1025px)",
  className,
  itemClassName,
}: RibbonGalleryProps<T>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gridRef = useRef<HTMLUListElement>(null);
  const kickerRef = useRef<HTMLSpanElement>(null);
  const lineRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const triggerRef = useRef<ScrollTrigger | null>(null);
  const ribbonKey = ribbon.join("|");

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(`${media} and ${MOTION_OK}`, () => {
        const root = rootRef.current;
        const stage = stageRef.current;
        const canvas = canvasRef.current;
        const grid = gridRef.current;
        if (!root || !stage || !canvas || !grid) return;
        stage.dataset.scene = "true";

        // ---- Heading: one steady move that starts before the section is pinned ----
        const state = { approach: 0, beat: 0, lead: RIBBON_FROM };
        const setters = lineRefs.current.flatMap((el, i) =>
          el ? [{ el, width: 0, sign: i === 0 ? 1 : -1, set: gsap.quickSetter(el, "x", "px") }] : []
        );
        const renderHeading = () => {
          const beat = (state.approach - 1) * BEATS.approach + state.beat;
          const travel = (beat - CROSS_AT) * LINE_SPEED;
          setters.forEach(({ set, width, sign }) => set(stage.clientWidth * (0.5 + sign * travel) - width / 2));
        };

        // ---- Ribbon ----
        const renderer: RibbonRenderer | null = createRibbonRenderer(canvas, ribbon.length);
        let ribbonShown = false;
        const renderRibbon = () => {
          const visible = state.lead > RIBBON_FROM && state.lead < RIBBON_TO + (renderer?.span ?? 0);
          if (!visible && !ribbonShown) return; // already cleared
          ribbonShown = visible;
          renderer?.draw(state.lead);
        };

        let live = true;
        const loadArt = () =>
          ribbon.forEach((src, i) => {
            const { props } = getImageProps({ src, alt: "", width: 640, height: 455 });
            const image = new window.Image();
            if (props.srcSet) image.srcset = props.srcSet;
            image.src = props.src;
            image.decode().then(
              () => {
                if (!live || !renderer) return;
                renderer.setArt(i, image);
                if (ribbonShown) renderer.draw(state.lead);
              },
              () => undefined // a missing image only leaves a gap in the ribbon
            );
          });

        const measure = () => {
          setters.forEach((line) => (line.width = line.el.offsetWidth));
          renderer?.resize();
          renderHeading();
          if (ribbonShown) renderer?.draw(state.lead);
        };
        const observer = new ResizeObserver(measure);
        observer.observe(stage);
        setters.forEach(({ el }) => observer.observe(el)); // the web font can land late
        measure();

        ScrollTrigger.create({ trigger: root, start: "top bottom+=150%", once: true, onEnter: loadArt });

        gsap.to(state, {
          approach: 1,
          ease: "none",
          onUpdate: renderHeading,
          scrollTrigger: { trigger: root, start: "top bottom", end: "top top", scrub: SCRUB },
        });

        // ---- Pinned timeline ----
        const cards = Array.from(grid.children) as HTMLElement[];
        const gridEnd = BEATS.grid.at + BEATS.grid.stagger * (cards.length - 1) + BEATS.grid.duration;
        const total = gridEnd + BEATS.hold;
        const timeline = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: stage,
            start: "top top",
            end,
            pin: true,
            scrub: SCRUB,
            anticipatePin: 1,
            invalidateOnRefresh: true,
          },
        });
        triggerRef.current = timeline.scrollTrigger ?? null;

        timeline
          .to(state, { beat: total, duration: total, onUpdate: renderHeading }, 0)
          .to(
            state,
            { lead: RIBBON_TO + (renderer?.span ?? 0), duration: BEATS.ribbon.duration, onUpdate: renderRibbon },
            BEATS.ribbon.at
          )
          .to(kickerRef.current, { opacity: 0, duration: BEATS.kickerOut.duration }, BEATS.kickerOut.at);

        cards.forEach((card, i) => {
          const side = (i % COLUMNS) - 1; // -1 left, 0 middle, 1 right
          const fromTop = i < COLUMNS;
          const at = BEATS.grid.at + i * BEATS.grid.stagger;
          timeline
            .fromTo(
              card,
              {
                x: () => side * stage.clientWidth * 0.3,
                // Just past the nearest edge, with room for the lean.
                y: () => (fromTop ? -(card.offsetTop + card.offsetHeight * 1.4) : stage.clientHeight - card.offsetTop + card.offsetHeight * 0.4),
              },
              { x: 0, y: 0, duration: BEATS.grid.duration, ease: "power2.out" },
              at
            )
            .fromTo(
              card,
              {
                transformPerspective: () => card.offsetWidth * 2.5,
                rotationX: fromTop ? -LEAN_X : LEAN_X,
                rotationY: side * -LEAN_Y,
                rotation: side * (fromTop ? 5 : -5),
              },
              { rotationX: 0, rotationY: 0, rotation: 0, duration: BEATS.grid.duration, ease: "power1.out" },
              at
            );
        });

        return () => {
          live = false;
          observer.disconnect();
          renderer?.dispose();
          triggerRef.current = null;
          delete stage.dataset.scene;
        };
      });
    },
    { scope: rootRef, dependencies: [ribbonKey, items.length, end, media], revertOnUpdate: true }
  );

  // Tabbing to a card that hasn't landed yet scrolls to the finished grid.
  const onFocus = (e: FocusEvent) => {
    const trigger = triggerRef.current;
    if (!trigger || !e.target.matches(":focus-visible")) return;
    requestAnimationFrame(() => window.scrollTo({ top: trigger.end - 1, behavior: "instant" }));
  };

  return (
    <div ref={rootRef} className={className}>
      <div ref={stageRef} className={styles.stage}>
        <h2 id={headingId} className={styles.heading}>
          <span ref={(el) => void (lineRefs.current[0] = el)} className={styles.line}>
            {lines[0]}
          </span>{" "}
          <span ref={kickerRef} className={styles.kicker}>
            {kicker}
          </span>{" "}
          <span ref={(el) => void (lineRefs.current[1] = el)} className={styles.line}>
            {lines[1]}
          </span>
        </h2>
        <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
        <ul ref={gridRef} className={styles.grid} onFocus={onFocus}>
          {items.map((item, i) => (
            <li key={getKey(item, i)} className={[styles.item, itemClassName].filter(Boolean).join(" ")}>
              {renderItem(item, i)}
            </li>
          ))}
        </ul>
        {footer && <div className={styles.footer}>{footer}</div>}
      </div>
    </div>
  );
}

export default RibbonGallery;
