"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { GlowingButton } from "@/components/ui/glowing-effect";
import { useLenis } from "./LenisProvider";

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

export default function PhotoLightbox({
  photo,
  onClose,
  onPrev,
  onNext,
  hasMultiple,
}) {
  const lenis = useLenis();

  useEffect(() => {
    if (!photo) return;
    lenis?.stop();

    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && hasMultiple) onPrev();
      if (e.key === "ArrowRight" && hasMultiple) onNext();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      lenis?.start();
    };
  }, [photo, onClose, onPrev, onNext, hasMultiple, lenis]);

  return (
    <AnimatePresence>
      {photo ? (
        <motion.div
          key="lightbox-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Inspect captured frame"
          className="fixed inset-0 z-50 bg-[#111113]/42 backdrop-blur-2xl backdrop-saturate-150 flex flex-col justify-between p-5 sm:p-10 cursor-pointer"
        >
          {/* Top bar */}
          <div className="flex items-center justify-between w-full max-w-[1200px] mx-auto pointer-events-none">
            <span className="mono-label text-[#f1f0ed]/85 pointer-events-auto" onClick={(e) => e.stopPropagation()}>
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
          </div>

          {/* Center image — clicking anywhere in empty space around the image closes */}
          <motion.div
            key={photo.id}
            initial={{ opacity: 0, y: 12, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.985 }}
            transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
            className="flex-1 flex items-center justify-center my-6 min-h-0"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-h-full max-w-[1040px] flex flex-col items-center cursor-default"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.url}
                alt={photo.caption || `Captured by ${photo.author}`}
                className="max-h-[68vh] w-auto max-w-full object-contain rounded-[6px] shadow-[0_24px_70px_rgba(0,0,0,0.35)]"
              />
            </div>
          </motion.div>

          {/* Bottom meta + nav */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[1200px] mx-auto border-t border-[#f1f0ed]/20 pt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4 cursor-default"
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
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
