"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import PixelatedImage from "./PixelatedImage";
import ImageTrail from "./ImageTrail";

function getTrailThumbUrl(url) {
  if (!url || typeof url !== "string") return "";
  if (url.startsWith("/")) return url;
  const marker = "/image/upload/";
  const idx = url.indexOf(marker);
  if (idx === -1 || !url.includes("res.cloudinary.com")) return url;
  const prefix = url.slice(0, idx + marker.length);
  const rest = url.slice(idx + marker.length);
  return `${prefix}w_360,c_limit,f_auto,q_auto/${rest}`;
}

function ZoomShotCard({
  photo,
  index,
  total,
  progress,
  rangeStart,
  rangeEnd,
  isLast,
  onSelectPhoto,
}) {
  const span = rangeEnd - rangeStart;
  const enterEnd = rangeStart + span * 0.34;
  const exitStart = rangeEnd - span * 0.25;

  const opacity = useTransform(
    progress,
    isLast
      ? [rangeStart, enterEnd, 1]
      : [rangeStart, enterEnd, exitStart, rangeEnd],
    isLast ? [0, 1, 1] : [0, 1, 1, 0]
  );

  const scale = useTransform(
    progress,
    isLast ? [rangeStart, enterEnd, 1] : [rangeStart, enterEnd, rangeEnd],
    isLast ? [0.76, 1, 1.06] : [0.76, 1, 1.14]
  );

  const y = useTransform(progress, [rangeStart, enterEnd], [18, 0]);
  const pointerEvents = useTransform(opacity, (v) =>
    v > 0.4 ? "auto" : "none"
  );

  return (
    <motion.button
      type="button"
      onClick={(e) => onSelectPhoto?.(photo, e.currentTarget.getBoundingClientRect())}
      style={{ opacity, scale, y, pointerEvents }}
      aria-label={
        photo.caption
          ? `${photo.caption} by ${photo.author}`
          : `Inspect shot by ${photo.author}`
      }
      className="group absolute inset-0 w-full h-full focus:outline-none cursor-pointer will-change-[transform,opacity]"
    >
      <PixelatedImage
        src={photo.url}
        alt={photo.caption || `Captured by ${photo.author}`}
        sizes="(max-width: 640px) 90vw, 820px"
        loading="lazy"
        decoding="async"
        theme="dark"
        pixelSize={18}
        className="w-full h-full"
        imgClassName="object-cover"
      />

      <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4 sm:p-6 bg-gradient-to-t from-[#111113]/75 via-[#111113]/25 to-transparent flex items-end justify-between gap-4">
        <div className="text-left space-y-0.5">
          <span className="mono-label text-[#f1f0ed]/75 block">
            RECENT SHOT {String(index + 1).padStart(2, "0")} /{" "}
            {String(total).padStart(2, "0")}
          </span>
          <p className="text-[15px] sm:text-[18px] font-medium text-[#f1f0ed]">
            {photo.author || "Anonymous"}
          </p>
        </div>
        {photo.caption ? (
          <p className="hidden sm:block text-[13px] text-[#f1f0ed]/80 max-w-[320px] text-right line-clamp-1">
            {photo.caption}
          </p>
        ) : null}
      </div>
    </motion.button>
  );
}

export default function GallerySpotlightSection({
  photos = [],
  onSelectPhoto,
}) {
  const sectionRef = useRef(null);
  const prefersReduced = useReducedMotion();
  const [trailReady, setTrailReady] = useState(false);

  const spotlightShots = useMemo(() => photos.slice(0, 4), [photos]);

  // Load only the previous 10 unique images (optimized thumbnails) so hover trail stays lag-free
  const trailItems = useMemo(() => {
    const seen = new Set();
    const urls = [];
    for (const photo of photos) {
      if (!photo?.url || seen.has(photo.id)) continue;
      seen.add(photo.id);
      urls.push(getTrailThumbUrl(photo.url));
      if (urls.length >= 10) break;
    }
    return urls;
  }, [photos]);

  // Mount ImageTrail only once the user scrolls near this section
  useEffect(() => {
    if (prefersReduced || trailReady) return;
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setTrailReady(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setTrailReady(true);
          observer.disconnect();
        }
      },
      { rootMargin: "350px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [prefersReduced, trailReady]);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start 0.25", "end end"],
  });

  // Subtle background depth zoom & scrim darken as showcase extends
  const bgScale = useTransform(scrollYProgress, [0, 1], [1.03, 1.12]);
  const scrimOpacity = useTransform(
    scrollYProgress,
    [0, 0.35, 0.52],
    [0.34, 0.42, 0.56]
  );

  // Stage 1 & 2: "Public" (above) from left, "Gallery" (below) from right -> converge vertically -> rise above extended box
  const publicX = useTransform(
    scrollYProgress,
    [0, 0.2, 0.34],
    ["-40vw", "-10vw", "0vw"]
  );
  const galleryX = useTransform(
    scrollYProgress,
    [0, 0.2, 0.34],
    ["40vw", "10vw", "0vw"]
  );
  const publicY = useTransform(scrollYProgress, [0, 0.2, 0.34], [-34, -18, 0]);
  const galleryY = useTransform(scrollYProgress, [0, 0.2, 0.34], [34, 18, 0]);
  const wordsGap = useTransform(
    scrollYProgress,
    [0, 0.22, 0.34],
    ["46px", "24px", "12px"]
  );
  const wordsOpacity = useTransform(scrollYProgress, [0, 0.12], [0.15, 1]);
  const titleGroupY = useTransform(
    scrollYProgress,
    [0.36, 0.5],
    ["0vh", "-35vh"]
  );
  const titleGroupScale = useTransform(
    scrollYProgress,
    [0.36, 0.5],
    [1, 0.64]
  );

  // Stage 3: Extending div opens smoothly from center
  const boxScaleX = useTransform(scrollYProgress, [0.38, 0.5], [0.06, 1]);
  const boxScaleY = useTransform(scrollYProgress, [0.38, 0.5], [0.04, 1]);
  const boxOpacity = useTransform(scrollYProgress, [0.37, 0.44], [0, 1]);
  const boxY = useTransform(scrollYProgress, [0.38, 0.5], [48, 54]);
  const boxPointerEvents = useTransform(boxOpacity, (v) =>
    v > 0.15 ? "auto" : "none"
  );

  // Stage 4 exit: New #f3f6f4 div opens from center going left and right into Public Archive
  const curtainScaleX = useTransform(scrollYProgress, [0.87, 0.98], [0, 1]);
  const curtainOpacity = useTransform(scrollYProgress, [0.87, 0.91], [0, 1]);

  if (prefersReduced) {
    return (
      <section
        aria-label="Public gallery spotlight"
        className="relative min-h-[90svh] flex flex-col items-center justify-center px-6 py-24 overflow-hidden"
      >
        <Image
          src="/gallery.webp"
          alt="Gallery wall backdrop"
          fill
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-[#111113]/50" />
        <div className="relative z-10 text-center space-y-8 max-w-[900px] w-full">
          <h2 className="flex flex-col items-center text-[42px] sm:text-[64px] leading-[1.02] text-[#f1f0ed] font-medium tracking-[-0.03em]">
            <span>Public</span>
            <span className="font-serif-italic font-normal">Gallery</span>
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {spotlightShots.map((photo) => (
              <button
                key={photo.id}
                type="button"
                onClick={(e) => onSelectPhoto?.(photo, e.currentTarget.getBoundingClientRect())}
                className="aspect-[16/10] rounded-[6px] overflow-hidden shadow-lg cursor-pointer"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.url}
                  alt={photo.caption || `Captured by ${photo.author}`}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      ref={sectionRef}
      aria-label="Public gallery spotlight"
      className="relative h-[440vh]"
    >
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden flex items-center justify-center">
        {/* Background gallery.webp */}
        <motion.div
          style={{ scale: bgScale }}
          className="absolute inset-0 will-change-transform"
        >
          <Image
            src="/gallery.webp"
            alt="Gallery exhibition wall"
            fill
            sizes="100vw"
            decoding="async"
            className="object-cover"
          />
        </motion.div>

        {/* Adaptive dark scrim for crisp readability */}
        <motion.div
          style={{ opacity: scrimOpacity }}
          className="pointer-events-none absolute inset-0 bg-[#111113]"
        />

        {/* Interactive ImageTrail hover effect (previous 10 images only) */}
        {trailReady && trailItems.length > 0 ? (
          <div className="hidden sm:block absolute inset-0 z-[15]">
            <ImageTrail
              items={trailItems}
              size={180}
              aspectRatio={1.15}
              radius={10}
              threshold={75}
              lifetime={0.45}
              appearScale={0}
              zoom={1.8}
              flash={0.35}
              exitScale={0.25}
              drift={0.25}
              rotation={6}
              tilt={4}
            />
          </div>
        ) : null}

        {/* Converging "Public" + "Gallery" Typography */}
        <motion.div
          style={{
            y: titleGroupY,
            scale: titleGroupScale,
            opacity: wordsOpacity,
          }}
          className="pointer-events-none relative z-20 flex items-center justify-center px-4 will-change-[transform,opacity]"
        >
          <motion.div
            style={{ gap: wordsGap }}
            className="flex flex-col items-center justify-center text-center text-[#f1f0ed] drop-shadow-[0_6px_28px_rgba(0,0,0,0.45)]"
          >
            <motion.span
              style={{ x: publicX, y: publicY }}
              className="text-[44px] sm:text-[72px] md:text-[88px] leading-[1.08] tracking-[-0.03em] font-medium will-change-transform"
            >
              Public
            </motion.span>
            <motion.span
              style={{ x: galleryX, y: galleryY }}
              className="font-serif-italic text-[48px] sm:text-[78px] md:text-[96px] leading-[1.08] tracking-[-0.02em] will-change-transform"
            >
              Gallery
            </motion.span>
          </motion.div>
        </motion.div>

        {/* Extending Showcase Div revealing latest shot images with zoom effect */}
        <motion.div
          style={{
            opacity: boxOpacity,
            scaleX: boxScaleX,
            scaleY: boxScaleY,
            y: boxY,
            pointerEvents: boxPointerEvents,
          }}
          className="absolute z-30 mt-12 w-[90vw] max-w-[820px] h-[52vh] sm:h-[58vh] max-h-[500px] rounded-[8px] overflow-hidden bg-[#111113] border border-[#f1f0ed]/25 shadow-[0_30px_90px_rgba(0,0,0,0.45)] will-change-[transform,opacity]"
        >
          {spotlightShots.map((photo, index) => {
            const total = spotlightShots.length;
            const windowStart = 0.49;
            const windowEnd = 0.87;
            const slice = (windowEnd - windowStart) / Math.max(1, total);
            const rangeStart = windowStart + index * slice - slice * 0.1;
            const rangeEnd = windowStart + (index + 1) * slice + slice * 0.1;

            return (
              <ZoomShotCard
                key={photo.id}
                photo={photo}
                index={index}
                total={total}
                progress={scrollYProgress}
                rangeStart={Math.max(0.47, rangeStart)}
                rangeEnd={Math.min(0.89, rangeEnd)}
                isLast={index === total - 1}
                onSelectPhoto={onSelectPhoto}
              />
            );
          })}
        </motion.div>

        {/* Center-out left & right opening curtain transitioning into Public Archive */}
        <motion.div
          aria-hidden="true"
          style={{
            scaleX: curtainScaleX,
            opacity: curtainOpacity,
            transformOrigin: "50% 50%",
          }}
          className="pointer-events-none absolute inset-0 z-40 bg-[#f3f6f4] will-change-[transform,opacity]"
        />
      </div>
    </section>
  );
}
