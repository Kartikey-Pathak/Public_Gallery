"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { GlowingButton } from "@/components/ui/glowing-effect";
import { useLenis } from "./LenisProvider";
import PixelatedImage from "./PixelatedImage";

function formatFrameDate(iso) {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

function getFlipGeometry(photo, originRect, viewport) {
  const vw =
    viewport?.width ||
    (typeof window !== "undefined" ? window.innerWidth : 1280);
  const vh =
    viewport?.height ||
    (typeof window !== "undefined" ? window.innerHeight : 760);

  const isSm = vw >= 640;
  const padX = isSm ? 80 : 40;
  const padTop = isSm ? 80 : 64;
  const padBottom = isSm ? 128 : 112;

  const availW = Math.min(1040, Math.max(200, vw - padX));
  const availH = Math.min(vh * 0.68, Math.max(180, vh - padTop - padBottom));
  const aspect = Math.max(0.25, (photo.width || 1200) / (photo.height || 900));

  let targetW = availW;
  let targetH = targetW / aspect;
  if (targetH > availH) {
    targetH = availH;
    targetW = targetH * aspect;
  }

  const targetCenterX = vw / 2;
  const targetCenterY = vh / 2 - 24;

  const hasOrigin =
    originRect && originRect.width > 0 && originRect.height > 0;

  return {
    targetW,
    targetH,
    from: hasOrigin
      ? {
          x: originRect.left + originRect.width / 2 - targetCenterX,
          y: originRect.top + originRect.height / 2 - targetCenterY,
          scaleX: originRect.width / Math.max(1, targetW),
          scaleY: originRect.height / Math.max(1, targetH),
        }
      : null,
  };
}

export default function PhotoLightbox({
  photo,
  originRect,
  onClose,
  onPrev,
  onNext,
  hasMultiple,
}) {
  const lenis = useLenis();
  const prefersReduced = useReducedMotion();
  const [viewport, setViewport] = useState(null);

  useEffect(() => {
    if (!photo) return;
    lenis?.stop();

    const syncViewport = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    };
    syncViewport();

    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && hasMultiple) onPrev();
      if (e.key === "ArrowRight" && hasMultiple) onNext();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", syncViewport);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", syncViewport);
      lenis?.start();
    };
  }, [photo, onClose, onPrev, onNext, hasMultiple, lenis]);

  const geometry = photo
    ? getFlipGeometry(photo, originRect, viewport)
    : null;
  const easeCurve = [0.22, 1, 0.36, 1];

  return (
    <AnimatePresence>
      {photo && geometry ? (
        <motion.div
          key="lightbox-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReduced ? 0.15 : 0.28, ease: easeCurve }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Inspect captured frame"
          className="fixed inset-0 z-50 bg-[#111113]/84 sm:bg-[#111113]/62 sm:backdrop-blur-md sm:backdrop-saturate-125 flex flex-col justify-between p-5 sm:p-10 cursor-pointer will-change-[opacity]"
        >
          {/* Top bar */}
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            transition={{ duration: 0.24, delay: 0.05, ease: easeCurve }}
            className="relative z-10 flex items-center justify-between w-full max-w-[1200px] mx-auto pointer-events-none"
          >
            <span
              className="mono-label text-[#f1f0ed]/85 pointer-events-auto"
              onClick={(e) => e.stopPropagation()}
            >
              {photo.isStarter ? "CURATED ARCHIVE" : "PUBLIC CAPTURE"}
            </span>
            <GlowingButton
              surface="glass"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              className="pointer-events-auto"
              buttonClassName="px-3.5 py-1.5"
            >
              CLOSE [ESC]
            </GlowingButton>
          </motion.div>

          {/* Center image: pure GPU transform (x, y, scaleX, scaleY) for lag-free 60/120fps */}
          <div className="pointer-events-none fixed inset-0 flex items-center justify-center px-5 sm:px-10 pt-16 pb-28 sm:pt-20 sm:pb-32">
            <motion.div
              key={photo.id}
              onClick={(e) => e.stopPropagation()}
              style={{
                width: geometry.targetW,
                height: geometry.targetH,
                transformOrigin: "center center",
              }}
              initial={
                prefersReduced
                  ? { opacity: 0 }
                  : geometry.from
                    ? { ...geometry.from, opacity: 1 }
                    : { x: 0, y: 14, scaleX: 0.96, scaleY: 0.96, opacity: 0 }
              }
              animate={{
                x: 0,
                y: 0,
                scaleX: 1,
                scaleY: 1,
                opacity: 1,
              }}
              exit={
                prefersReduced
                  ? { opacity: 0 }
                  : geometry.from
                    ? {
                        ...geometry.from,
                        opacity: [1, 1, 0],
                        transition: {
                          duration: 0.28,
                          ease: easeCurve,
                          opacity: { duration: 0.28, times: [0, 0.84, 1] },
                        },
                      }
                    : {
                        opacity: 0,
                        scaleX: 0.96,
                        scaleY: 0.96,
                        y: -8,
                        transition: { duration: 0.22, ease: easeCurve },
                      }
              }
              transition={
                prefersReduced
                  ? { duration: 0.15 }
                  : geometry.from
                    ? {
                        type: "spring",
                        stiffness: 350,
                        damping: 34,
                        mass: 0.72,
                      }
                    : { duration: 0.24, ease: easeCurve }
              }
              className="pointer-events-auto relative rounded-[8px] overflow-hidden bg-[#18181b] shadow-[0_24px_70px_rgba(0,0,0,0.35)] cursor-default will-change-transform"
            >
              <PixelatedImage
                src={photo.url}
                alt={photo.caption || `Captured by ${photo.author}`}
                sizes="(max-width: 640px) 92vw, 1040px"
                loading="eager"
                decoding="async"
                theme="dark"
                pixelSize={20}
                showStatusBadge
                statusLabel="RESOLVING FRAME"
                className="w-full h-full"
                imgClassName="object-cover"
              />
            </motion.div>
          </div>

          {/* Bottom meta + nav */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            transition={{ duration: 0.24, delay: 0.06, ease: easeCurve }}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-[1200px] mx-auto border-t border-[#f1f0ed]/20 pt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4 cursor-default"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-3">
                <span className="mono-label text-[#f1f0ed]">
                  {photo.author || "Anonymous"}
                </span>
                <span className="mono-label text-[#f1f0ed]/70">
                  {formatFrameDate(photo.createdAt)}
                </span>
              </div>
              {photo.caption ? (
                <p className="text-[14px] text-[#f1f0ed]/80 max-w-[540px]">
                  {photo.caption}
                </p>
              ) : null}
            </div>

            {hasMultiple ? (
              <div className="flex items-center gap-3">
                <GlowingButton
                  surface="glass"
                  onClick={onPrev}
                  buttonClassName="px-3.5 py-1.5"
                >
                  ← PREV
                </GlowingButton>
                <GlowingButton
                  surface="glass"
                  onClick={onNext}
                  buttonClassName="px-3.5 py-1.5"
                >
                  NEXT →
                </GlowingButton>
              </div>
            ) : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
