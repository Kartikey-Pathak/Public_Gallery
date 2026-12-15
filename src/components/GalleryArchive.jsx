"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import { GlowingButton } from "@/components/ui/glowing-effect";
import PixelatedImage from "./PixelatedImage";

function formatTimestamp(iso) {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

function ArchiveScrollRow({ photo, index, total, onSelectPhoto }) {
  const rowRef = useRef(null);
  const prefersReduced = useReducedMotion();
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const { scrollYProgress } = useScroll({
    target: rowRef,
    offset: ["start 0.78", "end 0.3"],
  });

  // Left image gently eases in and stays pinned while right text glides top -> bottom
  const imageScale = useTransform(scrollYProgress, [0, 0.25, 1], [0.95, 1, 1]);
  const imageOpacity = useTransform(
    scrollYProgress,
    [0, 0.16, 0.88, 1],
    [0.3, 1, 1, 0.4]
  );

  // Right cursive text moves smoothly from top of the image down to the bottom on desktop
  const textY = useTransform(scrollYProgress, [0.1, 0.85], ["0vh", "26vh"]);
  const textOpacity = useTransform(
    scrollYProgress,
    [0.05, 0.2, 0.82, 0.96],
    [0.15, 1, 1, 0.2]
  );

  const author = photo.author || "Anonymous";
  const description = photo.caption?.trim() || "Not to say anything";
  const timestamp = photo.isStarter
    ? "Curated Archive"
    : formatTimestamp(photo.createdAt);

  return (
    <article
      ref={rowRef}
      className="relative grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12 py-16 md:py-24 border-t border-dashed border-[#c9c7c1] md:min-h-[150vh]"
    >
      {/* Left: Fixed / Sticky Image */}
      <div className="md:col-span-7 md:sticky md:top-[14vh] md:self-start">
        <motion.button
          type="button"
          onClick={(e) => onSelectPhoto?.(photo, e.currentTarget.getBoundingClientRect())}
          style={
            prefersReduced
              ? undefined
              : { scale: imageScale, opacity: imageOpacity }
          }
          aria-label={`Inspect ${description} by ${author}`}
          className="group relative block w-full h-[46vh] sm:h-[58vh] md:h-[72vh] rounded-[6px] overflow-hidden bg-[#e5e3de] shadow-[0_14px_40px_rgba(0,0,0,0.1)] focus:outline-none cursor-pointer will-change-[transform,opacity]"
        >
          <PixelatedImage
            src={photo.url}
            alt={photo.caption || `Captured by ${author}`}
            loading="lazy"
            decoding="async"
            useNextImage={false}
            theme="light"
            pixelSize={18}
            className="w-full h-full"
            imgClassName="w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
          />
        </motion.button>
      </div>

      {/* Right: Cursive Name, Description & Timestamp scrolling top -> bottom */}
      <div className="md:col-span-5 relative flex flex-col justify-start">
        <motion.div
          style={
            prefersReduced
              ? undefined
              : isDesktop
                ? { y: textY, opacity: textOpacity }
                : { opacity: textOpacity }
          }
          className="md:sticky md:top-[16vh] space-y-5 sm:space-y-6 font-serif-italic text-[#111113] will-change-[transform,opacity]"
        >
          <p className="text-[16px] sm:text-[18px] leading-[1.3] text-[#6b6b6b]">
            Frame {String(index + 1).padStart(2, "0")} /{" "}
            {String(total).padStart(2, "0")}
          </p>

          <h3 className="text-[32px] sm:text-[42px] md:text-[46px] leading-[1.22] text-[#111113]">
            {author}
          </h3>

          <p className="text-[22px] sm:text-[26px] md:text-[28px] leading-[1.42] text-[#111113]/80 max-w-[440px]">
            {description}
          </p>

          <p className="text-[17px] sm:text-[19px] leading-[1.35] text-[#6b6b6b] pt-1">
            {timestamp}
          </p>
        </motion.div>
      </div>
    </article>
  );
}

export default function GalleryArchive({
  photos = [],
  communityCount = 0,
  onSelectPhoto,
  onOpenCamera,
}) {
  const [filter, setFilter] = useState("all");

  const visiblePhotos = useMemo(
    () =>
      filter === "community" ? photos.filter((p) => !p.isStarter) : photos,
    [filter, photos]
  );

  return (
    <section
      id="archive"
      aria-label="Public gallery archive"
      className="relative bg-[#f3f6f4] max-w-[1280px] mx-auto px-6 sm:px-14 lg:px-20 pt-16 sm:pt-24 pb-24 sm:pb-32"
    >
      {/* Archive Header */}
      <div className="pb-10 sm:pb-14 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="mono-label text-[#111113]">PUBLIC ARCHIVE</span>
          <span className="mono-label text-[#6b6b6b]">
            {String(visiblePhotos.length).padStart(2, "0")} FRAMES
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          {communityCount > 0 ? (
            <div className="flex items-center gap-2.5">
              <GlowingButton
                onClick={() => setFilter("all")}
                surface={filter === "all" ? "ink" : "light"}
                buttonClassName="px-3 py-1.5"
              >
                ALL
              </GlowingButton>
              <GlowingButton
                onClick={() => setFilter("community")}
                surface={filter === "community" ? "ink" : "light"}
                buttonClassName="px-3 py-1.5"
              >
                COMMUNITY ({communityCount})
              </GlowingButton>
            </div>
          ) : null}

          <GlowingButton onClick={onOpenCamera}>
            + CAPTURE FRAME
          </GlowingButton>
        </div>
      </div>

      {/* Scroll-Driven Left Image / Right Cursive Text Rows */}
      <div>
        {visiblePhotos.map((photo, index) => (
          <ArchiveScrollRow
            key={photo.id}
            photo={photo}
            index={index}
            total={visiblePhotos.length}
            onSelectPhoto={onSelectPhoto}
          />
        ))}
      </div>
    </section>
  );
}
