"use client";

import { useRef, type CSSProperties, type FocusEvent, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { Draggable } from "gsap/Draggable";
import { InertiaPlugin } from "gsap/InertiaPlugin";
import { gsap, ScrollTrigger, useGSAP, DURATION, EASE, MOTION_REDUCED } from "./config";

if (typeof window !== "undefined") {
  gsap.registerPlugin(Draggable, InertiaPlugin);
}

type RingCarouselProps<T> = {
  items: T[];
  getKey: (item: T, index: number) => string;
  /** Renders one card. Return a link: a click opens the front card and brings any other card to the front. */
  renderItem: (item: T, index: number) => ReactNode;
  /** What shows once a card has turned away. Without it, visitors see the front mirrored. Decorative: hidden from assistive tech. */
  renderBack?: (item: T, index: number) => ReactNode;
  /** Accessible name for the carousel. */
  label: string;
  /** Lean of the whole ring, in degrees. */
  tilt?: number;
  /** Auto-rotation speed, in degrees per second. */
  speed?: number;
  /** Rest after a drag or click before the ring starts turning again, in seconds. */
  resumeDelay?: number;
  className?: string;
  itemClassName?: string;
};

/** Ring radius and camera distance, as multiples of the card width (Figma: 487.7 and 2322.6 at a 487.7 card). */
const RADIUS = 1;
const PERSPECTIVE = 4.762;
/**
 * Cards are laid out this much larger and scaled back down. Browsers draw a 3D layer at its layout
 * size, and the camera enlarges the front card 1.27×, so without this it looks soft.
 */
const SUPERSAMPLE = 1.3;
/** A card within this many degrees of the centre counts as the front card. */
const FRONT_RANGE = 30;
/** How quickly the ring speeds up and slows down (higher is snappier). */
const SPEED_EASE = 4;

const FILL: CSSProperties = { position: "absolute", inset: 0 };
/** Two faces, back to back. Each one hides when it points away from the visitor. */
const FRONT: CSSProperties = { ...FILL, backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" };
const BACK: CSSProperties = { ...FRONT, transform: "rotateY(180deg)" };

const toDegrees = (radians: number) => (radians * 180) / Math.PI;
/** Shortest signed turn, in [-180, 180). */
const shortest = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180;

/**
 * Tilted 3D ring of evenly spaced cards that keeps turning on its own. It slows to a stop while the
 * pointer is over a card, a card has keyboard focus, or the ring is being dragged, then
 * carries on. Off-screen it pauses. Under reduced motion it never turns by itself and
 * moves are instant.
 * Size comes from the CSS variable --ring-card-width, set in className.
 */
export function RingCarousel<T>({
  items,
  getKey,
  renderItem,
  renderBack,
  label,
  tilt = 10,
  speed = 12,
  resumeDelay = 2,
  className,
  itemClassName,
}: RingCarouselProps<T>) {
  const stageRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLUListElement>(null);
  const draggedRef = useRef(false);
  const api = useRef<{ goTo: (index: number) => void; nearest: () => number; offset: (index: number) => number } | null>(null);
  const count = items.length;
  const step = 360 / count;

  useGSAP(
    (_, contextSafe) => {
      const stage = stageRef.current;
      const ring = ringRef.current;
      if (!stage || !ring || !contextSafe) return;
      const reduced = window.matchMedia(MOTION_REDUCED).matches;
      const stops = Array.from({ length: count }, (_, i) => i * step);

      const state = { spin: 0, velocity: 0, hover: false, pressed: false, inView: false, resumeAt: 0 };
      const proxy = document.createElement("div");
      let degreesPerPx = 0;

      const render = () => gsap.set(ring, { rotationY: state.spin });
      const offset = (i: number) => shortest(state.spin + stops[i]);
      const nearestTo = (spin: number) =>
        stops.reduce((best, stop, i) => (Math.abs(shortest(spin + stop)) < Math.abs(shortest(spin + stops[best])) ? i : best), 0);
      const hold = () => {
        state.velocity = 0;
        state.resumeAt = gsap.ticker.time + resumeDelay;
      };

      const measure = () => {
        const width = ((ring.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0) / SUPERSAMPLE;
        // Dragging moves the front card with the pointer: it sits RADIUS closer to the camera.
        const frontScale = PERSPECTIVE / (PERSPECTIVE - RADIUS);
        degreesPerPx = width ? toDegrees(1 / (width * RADIUS * frontScale)) : 0;
      };

      const syncFromProxy = () => {
        state.spin = Number(gsap.getProperty(proxy, "x")) * degreesPerPx;
        render();
      };

      const turnTo = (i: number) => {
        gsap.killTweensOf([state, proxy]);
        state.velocity = 0;
        gsap.to(state, {
          spin: state.spin - offset(i),
          duration: reduced ? 0 : DURATION.slow * 1.5,
          ease: EASE.out,
          onUpdate: render,
          onComplete: hold,
        });
      };

      const [drag] = Draggable.create(proxy, {
        type: "x",
        trigger: stage,
        inertia: !reduced,
        dragClickables: true,
        minimumMovement: 6,
        maxDuration: 1.4,
        minDuration: 0.35,
        overshootTolerance: 0,
        // Always land with a card facing the visitor.
        snap: {
          x: (x: number) => {
            if (!degreesPerPx) return x;
            const spin = x * degreesPerPx;
            return (spin - shortest(spin + stops[nearestTo(spin)])) / degreesPerPx;
          },
        },
        onPress() {
          gsap.killTweensOf([state, proxy]);
          draggedRef.current = false;
          state.pressed = true;
          state.velocity = 0;
          measure();
          if (degreesPerPx) gsap.set(proxy, { x: state.spin / degreesPerPx });
          this.update();
        },
        onDragStart() {
          draggedRef.current = true;
          stage.dataset.dragging = "true";
        },
        onDrag: syncFromProxy,
        onThrowUpdate: syncFromProxy,
        onThrowComplete: hold,
        onRelease() {
          delete stage.dataset.dragging;
          state.pressed = false;
          hold();
          if (draggedRef.current && !this.tween) turnTo(nearestTo(state.spin));
        },
      });

      api.current = {
        goTo: contextSafe(turnTo),
        nearest: () => nearestTo(state.spin),
        offset,
      };

      const tick = (time: number, deltaMs: number) => {
        if (!state.inView || state.pressed || drag.isThrowing || gsap.isTweening(state)) return;
        const focused = ring.querySelector(":focus-visible") !== null;
        const target = state.hover || focused || time < state.resumeAt ? 0 : speed;
        // Cap the step so the ring doesn't jump after a background tab wakes up.
        const dt = Math.min(deltaMs / 1000, 0.05);
        state.velocity += (target - state.velocity) * (1 - Math.exp(-SPEED_EASE * dt));
        if (target === 0 && state.velocity < 0.05) {
          state.velocity = 0;
          return;
        }
        state.spin += state.velocity * dt;
        render();
      };

      // Only a mouse can hover; on touch, press and release already pause the ring.
      const onOver = (e: PointerEvent) => {
        if (e.pointerType === "mouse") state.hover = (e.target as Element).closest("li") !== null;
      };
      const onLeave = () => {
        state.hover = false;
      };

      measure();
      const viewTrigger = ScrollTrigger.create({
        trigger: stage,
        start: "top bottom",
        end: "bottom top",
        onToggle: (self) => {
          state.inView = self.isActive;
        },
        onRefresh: (self) => {
          state.inView = self.isActive;
          measure();
        },
      });
      stage.addEventListener("pointerover", onOver);
      stage.addEventListener("pointerleave", onLeave);
      if (!reduced) gsap.ticker.add(tick);

      return () => {
        gsap.ticker.remove(tick);
        gsap.killTweensOf([state, proxy]);
        viewTrigger.kill();
        stage.removeEventListener("pointerover", onOver);
        stage.removeEventListener("pointerleave", onLeave);
        drag.kill();
        api.current = null;
      };
    },
    { scope: stageRef, dependencies: [count, speed, resumeDelay] }
  );

  const indexOf = (target: EventTarget) => {
    const li = (target as Element).closest("li");
    return li ? Array.from(ringRef.current?.children ?? []).indexOf(li) : -1;
  };

  // The front card follows its link; any other card comes to the front first.
  const onClickCapture = (e: MouseEvent) => {
    const index = indexOf(e.target);
    if (draggedRef.current) {
      draggedRef.current = false;
    } else if (index < 0 || !api.current || Math.abs(api.current.offset(index)) <= FRONT_RANGE) {
      return;
    } else {
      api.current.goTo(index);
    }
    e.preventDefault();
    e.stopPropagation();
  };

  // Tabbing through the cards turns the ring to the focused one.
  const onFocus = (e: FocusEvent) => {
    const index = indexOf(e.target);
    if (index >= 0 && e.target.matches(":focus-visible")) api.current?.goTo(index);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const index = indexOf(e.target);
    if (index < 0) return;
    e.preventDefault();
    const next = (index + (e.key === "ArrowRight" ? 1 : -1) + count) % count;
    ringRef.current?.children[next]?.querySelector<HTMLElement>("a, button")?.focus({ preventScroll: true });
  };

  return (
    <div
      ref={stageRef}
      className={className}
      style={
        { position: "relative", perspective: `calc(var(--ring-card-width) * ${PERSPECTIVE})`, touchAction: "pan-y" } as CSSProperties
      }
      role="group"
      aria-roledescription="carousel"
      aria-label={label}
      onClickCapture={onClickCapture}
      onFocus={onFocus}
      onKeyDown={onKeyDown}
    >
      {/* These two layers cut through the middle of the ring, so they must let clicks reach the cards behind them. */}
      <div style={{ ...FILL, transformStyle: "preserve-3d", transform: `rotateZ(${tilt}deg)`, pointerEvents: "none" }}>
        <ul
          ref={ringRef}
          style={{ position: "absolute", inset: 0, margin: 0, padding: 0, listStyle: "none", transformStyle: "preserve-3d" }}
        >
          {items.map((item, i) => (
            <li
              key={getKey(item, i)}
              className={itemClassName}
              style={{
                position: "absolute",
                pointerEvents: "auto",
                top: "50%",
                left: "50%",
                inlineSize: `calc(var(--ring-card-width) * ${SUPERSAMPLE})`,
                transformStyle: "preserve-3d",
                transform: `translate(-50%, -50%) rotateY(${i * step}deg) translateZ(calc(var(--ring-card-width) * ${RADIUS})) scale(${1 / SUPERSAMPLE})`,
              }}
            >
              <div style={renderBack ? FRONT : FILL}>{renderItem(item, i)}</div>
              {renderBack && (
                <div aria-hidden="true" style={BACK}>
                  {renderBack(item, i)}
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default RingCarousel;
