"use client";

import { useRef } from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import { LinkPreview } from "@/components/ui/link-preview";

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
    italic ? [0.45, 0.75] : [0.55, 1]
  );

  if (prefersReduced) {
    return (
      <span
        className={
          italic ? "font-serif-italic text-[#111113]/75" : "text-[#111113]"
        }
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

function InlinePill({ photo, progress, range, onSelectPhoto }) {
  const prefersReduced = useReducedMotion();
  const scale = useTransform(progress, range, [0.9, 1]);
  const opacity = useTransform(progress, range, [0.35, 1]);

  return (
    <LinkPreview
      imageSrc={photo.url}
      author={photo.author}
      caption={photo.caption}
      onClick={() => onSelectPhoto?.(photo)}
      className="align-baseline mx-1.5"
    >
      <motion.span
        style={prefersReduced ? undefined : { scale, opacity }}
        className="inline-flex translate-y-[0.12em] overflow-hidden rounded-full w-[2.7em] h-[0.76em] shadow-[0_4px_14px_rgba(0,0,0,0.08)]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photo.url}
          alt={photo.caption || "Gallery frame"}
          className="w-full h-full object-cover"
          loading="lazy"
        />
      </motion.span>
    </LinkPreview>
  );
}

function StatementBlock({ tokens, onSelectPhoto }) {
  const containerRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start 0.85", "end 0.45"],
  });

  const total = tokens.length;

  return (
    <p
      ref={containerRef}
      className="text-center text-[28px] sm:text-[36px] md:text-[44px] leading-[1.28] tracking-[-0.02em] font-medium max-w-[820px] mx-auto overflow-visible"
    >
      {tokens.map((token, idx) => {
        const start = idx / total;
        const end = Math.min(1, start + 1.8 / total);

        if (token.type === "pill") {
          return (
            <InlinePill
              key={`pill-${idx}`}
              photo={token.photo}
              progress={scrollYProgress}
              range={[start, end]}
              onSelectPhoto={onSelectPhoto}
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

export default function ScrollStatement({ photos = [], onSelectPhoto }) {
  const frameAt = (idx, fallbackUrl) =>
    photos[idx] ||
    photos[idx % Math.max(1, photos.length)] || {
      id: `fallback-${idx}`,
      url: fallbackUrl,
      author: "Gallery Archive",
      caption: "Captured frame",
    };

  const f0 = frameAt(0, "/frames/frame-1.jpg");
  const f1 = frameAt(1, "/frames/frame-2.jpg");
  const f3 = frameAt(3, "/frames/frame-4.jpg");
  const f4 = frameAt(4, "/frames/frame-5.jpg");
  const f5 = frameAt(5, "/frames/frame-6.jpg");

  const statements = [
    [
      { text: "Strangers" },
      { text: "pass" },
      { text: "through." },
      { text: "Someone" },
      { text: "stops" },
      { text: "for" },
      { type: "pill", photo: f0 },
      { text: "the", italic: true },
      { text: "light.", italic: true },
    ],
    [
      { text: "A" },
      { text: "quiet" },
      { text: "corner." },
      { text: "A" },
      { text: "sky" },
      { type: "pill", photo: f1 },
      { text: "that", italic: true },
      { text: "wouldn't", italic: true },
      { text: "wait.", italic: true },
    ],
    [
      { text: "Empty" },
      { text: "roads" },
      { text: "at" },
      { text: "dusk." },
      { text: "Rooms" },
      { text: "where" },
      { type: "pill", photo: f4 },
      { text: "a", italic: true },
      { text: "warm", italic: true },
      { text: "lamp", italic: true },
      { text: "still" },
      { text: "burns." },
    ],
    [
      { text: "Moments" },
      { text: "too" },
      { text: "ordinary" },
      { text: "to" },
      { text: "explain," },
      { type: "pill", photo: f3 },
      { text: "kept", italic: true },
      { text: "in", italic: true },
      { text: "passing.", italic: true },
    ],
    [
      { text: "One" },
      { text: "shutter" },
      { text: "click," },
      { text: "left" },
      { text: "here" },
      { type: "pill", photo: f5 },
      { text: "for", italic: true },
      { text: "whoever", italic: true },
      { text: "arrives", italic: true },
      { text: "next.", italic: true },
    ],
  ];

  return (
    <section
      aria-label="Gallery statement"
      className="px-6 sm:px-12 py-28 sm:py-40 flex flex-col gap-20 sm:gap-28 max-w-[1200px] mx-auto overflow-visible"
    >
      {statements.map((tokens, i) => (
        <StatementBlock
          key={i}
          tokens={tokens}
          onSelectPhoto={onSelectPhoto}
        />
      ))}
    </section>
  );
}
