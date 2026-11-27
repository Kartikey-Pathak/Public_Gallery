"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { useLenis } from "./LenisProvider";

function LocalClock() {
  const [time, setTime] = useState("--:--");

  useEffect(() => {
    const update = () => {
      const now = new Date();
      const formatted = new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(now);
      setTime(formatted);
    };

    update();
    const id = setInterval(update, 15000);
    return () => clearInterval(id);
  }, []);

  return <span className="mono-label text-[#6b6b6b]">LOCAL · {time}</span>;
}

function GiantWordmark() {
  const containerRef = useRef(null);
  const prefersReduced = useReducedMotion();

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const smoothX = useSpring(rawX, { stiffness: 90, damping: 24 });
  const smoothY = useSpring(rawY, { stiffness: 90, damping: 24 });

  const letters = "THE VAULT".split("");

  const handlePointerMove = (e) => {
    if (prefersReduced || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    rawX.set(nx * 18);
    rawY.set(ny * 8);
  };

  const handlePointerLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative w-full pt-10 pb-0 overflow-hidden select-none"
      style={{
        background: "linear-gradient(to bottom, var(--bg) 0%, var(--fade-cool) 100%)",
      }}
    >
      <p className="mono-label text-[#6b6b6b] text-center mb-6 sm:mb-10">
        MOVE YOUR CURSOR
      </p>

      <div className="h-[clamp(58px,11.5vw,160px)] overflow-hidden flex items-start justify-center px-3 sm:px-6">
        <motion.div
          style={prefersReduced ? undefined : { x: smoothX, y: smoothY }}
          className="font-sans font-extrabold uppercase tracking-[-0.045em] text-[#111113] leading-[0.82] whitespace-nowrap text-[clamp(68px,15.5vw,225px)] flex"
          aria-hidden="true"
        >
          {letters.map((char, index) => (
            <span
              key={index}
              className="inline-block transition-transform duration-500 ease-out hover:-translate-y-2"
            >
              {char === " " ? "\u00A0" : char}
            </span>
          ))}
        </motion.div>
      </div>
    </div>
  );
}

export default function VaultFooter({
  communityCount = 0,
  totalCount = 0,
  onOpenCamera,
}) {
  const lenis = useLenis();

  const scrollToRing = () => {
    if (lenis) {
      lenis.scrollTo(0, { duration: 1.4 });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <footer className="border-t border-[#dcdbd7] pt-16 sm:pt-24">
      <div className="max-w-[1280px] mx-auto px-6 sm:px-16 lg:px-20 pb-16 sm:pb-24">
        {/* Top row */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-14 sm:pb-20">
          <p className="text-[20px] sm:text-[24px] leading-[1.2] tracking-[-0.02em] font-medium text-[#111113]">
            Captured slowly,
            <br />
            <span className="font-serif-italic text-[#6b6b6b]">together.</span>
          </p>

          <div className="flex flex-col sm:items-end gap-2">
            <LocalClock />
            <button
              type="button"
              onClick={scrollToRing}
              className="mono-label text-[#111113] vault-link cursor-pointer text-left"
            >
              ↑ Back to the ring
            </button>
          </div>
        </div>

        {/* 3 columns */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-12 sm:gap-16">
          <div className="space-y-3">
            <h3 className="mono-label text-[#6b6b6b]">GALLERY</h3>
            <ul className="space-y-2 text-[14px] text-[#111113]">
              <li>
                <button
                  type="button"
                  onClick={scrollToRing}
                  className="vault-link cursor-pointer"
                >
                  3D Circular Ring
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    if (lenis) {
                      lenis.scrollTo("#archive", { duration: 1.3 });
                    } else {
                      document
                        .getElementById("archive")
                        ?.scrollIntoView({ behavior: "smooth" });
                    }
                  }}
                  className="vault-link cursor-pointer"
                >
                  Public Archive ({totalCount})
                </button>
              </li>
              <li>
                <span className="text-[#6b6b6b]">
                  {communityCount} visitor{" "}
                  {communityCount === 1 ? "capture" : "captures"}
                </span>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="mono-label text-[#6b6b6b]">PARTICIPATE</h3>
            <ul className="space-y-2 text-[14px] text-[#111113]">
              <li>
                <button
                  type="button"
                  onClick={onOpenCamera}
                  className="vault-link underline underline-offset-4 decoration-[#dcdbd7] hover:decoration-[#111113] cursor-pointer"
                >
                  Open camera &amp; leave a frame →
                </button>
              </li>
              <li className="text-[#6b6b6b]">
                Stored via Cloudinary &amp; MongoDB
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="mono-label text-[#6b6b6b]">CREDITS</h3>
            <div className="space-y-2 text-[14px] text-[#111113]">
              <p>Frames belong to whoever saw them.</p>
              <p className="text-[#6b6b6b]">Taste &amp; stillness shared.</p>
              <p className="mono-label text-[#6b6b6b] pt-2">
                Built with Next.js, Motion, Lenis.
              </p>
            </div>
          </div>
        </div>
      </div>

      <GiantWordmark />
    </footer>
  );
}
