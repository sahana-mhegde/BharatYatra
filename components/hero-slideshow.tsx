"use client";

import Image from "next/image";
import Link from "next/link";
import { type ReactNode, useEffect, useState, useSyncExternalStore } from "react";
import { SLIDES, type Slide } from "@/lib/slides";

const SLIDE_MS = 6000;

/** The Travel form, filled in for a family trip to this slide's place. */
function planHref(slide: Slide) {
  return `/plan?${new URLSearchParams({ place: slide.place, interests: slide.famousFor })}`;
}

// True when the visitor's device asks for less motion.
const motionQuery = "(prefers-reduced-motion: reduce)";
const subscribeMotion = (onChange: () => void) => {
  const media = window.matchMedia(motionQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
};
const prefersReducedMotion = () => window.matchMedia(motionQuery).matches;

const controlClass =
  "rounded-full bg-black/35 px-3 py-1.5 text-sm text-white backdrop-blur-sm transition hover:bg-black/55 focus-visible:outline-2 focus-visible:outline-white";

/**
 * Homepage slideshow: photos of India's great places cross-fade every few
 * seconds, each slowly zooming ("Ken Burns"). Pause/play, previous/next and
 * dots; pauses when the tab is hidden. Clicking a photo opens the Travel
 * form, planning a 4-day family trip to that place. With reduced motion it doesn't
 * zoom or auto-play. `children` (the title) sits on top.
 */
export function HeroSlideshow({ children }: { children: ReactNode }) {
  const reducedMotion = useSyncExternalStore(subscribeMotion, prefersReducedMotion, () => false);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  // Only photos up to one ahead of the furthest shown are loaded.
  const [furthest, setFurthest] = useState(0);

  const playing = !paused && !reducedMotion;

  function goTo(next: number) {
    const wrapped = (next + SLIDES.length) % SLIDES.length;
    setIndex(wrapped);
    setFurthest((f) => Math.max(f, wrapped));
  }

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return; // don't advance in a background tab
      setIndex((i) => {
        const next = (i + 1) % SLIDES.length;
        setFurthest((f) => Math.max(f, next));
        return next;
      });
    }, SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [playing]);

  const slide = SLIDES[index];

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Places to visit in India"
      className="relative h-[clamp(420px,72vh,760px)] w-full overflow-hidden bg-slate-900"
    >
      {SLIDES.map((s, i) => {
        if (i > furthest + 1 && i !== SLIDES.length - 1) return null;
        const active = i === index;
        return (
          <div
            key={s.src}
            aria-hidden={!active}
            className={`absolute inset-0 transition-opacity duration-[1200ms] ${
              active ? "opacity-100" : "opacity-0"
            }`}
          >
            <Image
              src={s.src}
              alt={s.title}
              fill
              priority={i === 0}
              sizes="100vw"
              className={`object-cover ${active && !reducedMotion ? "ken-burns" : ""}`}
            />
          </div>
        );
      })}

      {/* Darken top and bottom so the title and controls stay readable */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/10 to-black/60"
      />

      {/* The whole photo is a link: plan a family trip to this place */}
      <Link
        href={planHref(slide)}
        aria-label={`Plan a 4-day family trip to ${slide.place}`}
        className="absolute inset-0 cursor-pointer"
      />

      <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-6 text-center">
        {children}
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-3 px-4 pb-4 sm:flex-row sm:items-end sm:justify-between [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
        <p aria-live={playing ? "off" : "polite"} className="text-sm text-white drop-shadow">
          <span className="font-semibold">{slide.title}</span>
          <Link
            href={planHref(slide)}
            className="mt-1 mb-1 block w-fit rounded-full bg-amber-300 px-3 py-1 text-xs font-semibold text-slate-950 hover:bg-amber-200"
          >
            🧳 Plan a 4-day trip to {slide.place}
          </Link>
          <Link href="/credits" className="block text-[11px] text-white/75 underline hover:text-white">
            Photo credits
          </Link>
        </p>

        <div className="flex flex-col items-start gap-2 sm:items-end">
          <div className="flex gap-2">
            <button type="button" className={controlClass} onClick={() => goTo(index - 1)}>
              <span aria-hidden="true">‹</span>
              <span className="sr-only">Previous photo</span>
            </button>
            {!reducedMotion && (
              <button type="button" className={controlClass} onClick={() => setPaused(!paused)}>
                {paused ? "▶ Play" : "❚❚ Pause"}
              </button>
            )}
            <button type="button" className={controlClass} onClick={() => goTo(index + 1)}>
              <span aria-hidden="true">›</span>
              <span className="sr-only">Next photo</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SLIDES.map((s, i) => (
              <button
                key={s.src}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Show ${s.title}`}
                aria-current={i === index ? "true" : undefined}
                className={`h-2 rounded-full transition-all ${
                  i === index ? "w-6 bg-white" : "w-2 bg-white/50 hover:bg-white/80"
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
