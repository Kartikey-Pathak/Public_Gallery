"use client";

import { useEffect, useState } from "react";
import { TextHoverEffect } from "@/components/ui/text-hover-effect";
import { GlowingButton } from "@/components/ui/glowing-effect";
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
  return (
    <div
      className="relative w-full pt-10 pb-2 overflow-hidden select-none"
      style={{
        background:
          "linear-gradient(to bottom, var(--bg) 0%, var(--fade-cool) 100%)",
      }}
    >
      <p className="mono-label text-[#6b6b6b] text-center mb-4 sm:mb-6">
        MOVE YOUR CURSOR
      </p>

      <div className="w-full max-w-[1360px] mx-auto px-3 sm:px-6 h-[92px] sm:h-[150px] md:h-[210px] lg:h-[250px] flex items-center justify-center">
        <TextHoverEffect text="GALLERY" />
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
    <footer className="border-t border-dashed border-[#c9c7c1] pt-16 sm:pt-24">
      <div className="max-w-[1280px] mx-auto px-6 sm:px-16 lg:px-20 pb-16 sm:pb-24">
        {/* Top row */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-14 sm:pb-20">
          <p className="text-[20px] sm:text-[24px] leading-[1.2] tracking-[-0.02em] font-medium text-[#111113]">
            Captured slowly,
            <br />
            <span className="font-serif-italic text-[#6b6b6b]">together.</span>
          </p>

          <div className="flex flex-col sm:items-end gap-2.5">
            <LocalClock />
            <GlowingButton
              onClick={scrollToRing}
              buttonClassName="px-3.5 py-1.5"
            >
              ↑ Back to gallery
            </GlowingButton>
          </div>
        </div>

        {/* 3 columns */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-12 sm:gap-16">
          <div className="space-y-3">
            <h3 className="mono-label text-[#6b6b6b]">GALLERY</h3>
            <ul className="space-y-2.5 text-[14px] text-[#111113]">
              <li>
                <GlowingButton
                  onClick={scrollToRing}
                  buttonClassName="px-3.5 py-1.5"
                >
                  Gallery Field
                </GlowingButton>
              </li>
              <li>
                <GlowingButton
                  onClick={() => {
                    if (lenis) {
                      lenis.scrollTo("#archive", { duration: 1.3 });
                    } else {
                      document
                        .getElementById("archive")
                        ?.scrollIntoView({ behavior: "smooth" });
                    }
                  }}
                  buttonClassName="px-3.5 py-1.5"
                >
                  Public Archive ({totalCount})
                </GlowingButton>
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
            <ul className="space-y-2.5 text-[14px] text-[#111113]">
              <li>
                <GlowingButton
                  onClick={onOpenCamera}
                  buttonClassName="px-3.5 py-1.5"
                >
                  Open camera &amp; leave a frame →
                </GlowingButton>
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
