"use client";

import { useRef } from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";

function Word({ children, progress, range, italic = false }) {
  const prefersReduced = useReducedMotion();
  const color = useTransform(
    progress,
    range,
    ["var(--ink-ghost)", "var(--ink)"]
  );
  const opacity = useTransform(
    progress,
    range,
    italic ? [0.45, 0.72] : [0.55, 1]
  );

  if (prefersReduced) {
    return (
      <span
        className={italic ? "font-serif-italic text-[#111113]/75" : "text-[#111113]"}
      >
        {children}{" "}
      </span>
    );
  }

  return (
    <motion.span
      style={{ color, opacity }}
      className={italic ? "font-serif-italic" : ""}
    >
      {children}{" "}
    </motion.span>
  );
}

function InlinePill({ src, alt, progress, range }) {
  const prefersReduced = useReducedMotion();
  const scale = useTransform(progress, range, [0.9, 1]);
  const opacity = useTransform(progress, range, [0.35, 1]);

  return (
    <motion.span
      style={prefersReduced ? undefined : { scale, opacity }}
      className="inline-flex align-baseline mx-1.5 translate-y-[0.12em] overflow-hidden rounded-full w-[2.7em] h-[0.76em] shadow-[0_4px_14px_rgba(0,0,0,0.08)]"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        className="w-full h-full object-cover"
        loading="lazy"
      />
    </motion.span>
  );
}

function StatementBlock({ tokens }) {
  const containerRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start 0.85", "end 0.45"],
  });

  const total = tokens.length;

  return (
    <p
      ref={containerRef}
      className="text-center text-[28px] sm:text-[36px] md:text-[44px] leading-[1.24] tracking-[-0.02em] font-medium max-w-[780px] mx-auto"
    >
      {tokens.map((token, idx) => {
        const start = idx / total;
        const end = Math.min(1, start + 1.8 / total);

        if (token.type === "pill") {
          return (
            <InlinePill
              key={`pill-${idx}`}
              src={token.src}
              alt={token.alt}
              progress={scrollYProgress}
              range={[start, end]}
            />
          );
        }

        return (
          <Word
            key={`word-${idx}`}
            progress={scrollYProgress}
            range={[start, end]}
            italic={token.italic}
          >
            {token.text}
          </Word>
        );
      })}
    </p>
  );
}

export default function ScrollStatement({ photos = [] }) {
  const pillOne = photos[0] || {
    url: "/frames/frame-1.jpg",
    caption: "Captured frame",
  };
  const pillTwo = photos[1] || photos[0] || {
    url: "/frames/frame-3.jpg",
    caption: "Captured frame",
  };

  const statements = [
    [
      { text: "Strangers" },
      { text: "pass" },
      { text: "through." },
      { text: "Someone" },
      { text: "stops" },
      { text: "for" },
      { text: "the" },
      { text: "light." },
    ],
    [
      { text: "A" },
      { text: "quiet" },
      { text: "corner." },
      { text: "A" },
      { text: "sky" },
      { type: "pill", src: pillOne.url, alt: pillOne.caption || "Gallery frame" },
      { text: "that", italic: true },
      { text: "wouldn't", italic: true },
      { text: "wait.", italic: true },
    ],
    [
      { text: "One" },
      { text: "shutter" },
      { text: "click," },
      { text: "left" },
      { text: "here" },
      { type: "pill", src: pillTwo.url, alt: pillTwo.caption || "Gallery frame" },
      { text: "for", italic: true },
      { text: "whoever", italic: true },
      { text: "arrives", italic: true },
      { text: "next.", italic: true },
    ],
  ];

  return (
    <section
      aria-label="Gallery statement"
      className="px-6 sm:px-12 py-28 sm:py-40 flex flex-col gap-20 sm:gap-28 max-w-[1200px] mx-auto"
    >
      {statements.map((tokens, i) => (
        <StatementBlock key={i} tokens={tokens} />
      ))}
    </section>
  );
}
