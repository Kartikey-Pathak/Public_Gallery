"use client";

import { useMemo, useRef } from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";

const DESCRIPTION_LINES = [
  "Strangers pass through. Someone stops for the light.",
  "A quiet corner, a sky that wouldn't wait —",
  "one shutter click, left here for whoever arrives next.",
];

function CursiveChar({ char, progress, range }) {
  const opacity = useTransform(progress, range, [0.06, 1]);
  const x = useTransform(progress, range, [-4, 0]);
  const y = useTransform(progress, range, [3, 0]);

  return (
    <motion.span
      style={{ opacity, x, y }}
      className="inline-block will-change-[opacity,transform]"
    >
      {char}
    </motion.span>
  );
}

export default function ScrollStatement() {
  const sectionRef = useRef(null);
  const prefersReduced = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start 0.35", "end 0.95"],
  });

  // Precompute character indices so words stay together and write sequentially
  const { linesWithIndices, totalChars } = useMemo(() => {
    let cursor = 0;
    const mapped = DESCRIPTION_LINES.map((line) => {
      const words = line.split(" ").map((word) => {
        const chars = word.split("").map((ch) => {
          const idx = cursor;
          cursor += 1;
          return { ch, idx };
        });
        // Count space as a tiny beat in timing
        cursor += 1;
        return chars;
      });
      return words;
    });
    return { linesWithIndices: mapped, totalChars: Math.max(1, cursor) };
  }, []);

  if (prefersReduced) {
    return (
      <section
        aria-label="Gallery description"
        className="px-6 sm:px-12 py-28 sm:py-36 max-w-[820px] mx-auto text-center"
      >
        <div className="space-y-4 font-serif-italic text-[28px] sm:text-[40px] md:text-[48px] leading-[1.3] text-[#111113]">
          {DESCRIPTION_LINES.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section
      ref={sectionRef}
      aria-label="Gallery description"
      className="relative h-[220vh]"
    >
      <div className="sticky top-0 h-[100svh] flex items-center justify-center px-6 sm:px-12">
        <div className="max-w-[840px] mx-auto text-center space-y-3 sm:space-y-4 font-serif-italic text-[27px] sm:text-[40px] md:text-[48px] leading-[1.32] text-[#111113]">
          {linesWithIndices.map((words, lineIdx) => (
            <p key={lineIdx}>
              {words.map((chars, wordIdx) => (
                <span key={wordIdx} className="inline-block whitespace-nowrap">
                  {chars.map(({ ch, idx }) => {
                    // Finish writing by 0.78 progress so the full text stays visible cleanly
                    const start = (idx / totalChars) * 0.72;
                    const end = Math.min(0.82, start + 0.06);
                    return (
                      <CursiveChar
                        key={idx}
                        char={ch}
                        progress={scrollYProgress}
                        range={[start, end]}
                      />
                    );
                  })}
                  {wordIdx < words.length - 1 ? <span>&nbsp;</span> : null}
                </span>
              ))}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}
