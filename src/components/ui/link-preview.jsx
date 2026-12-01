"use client";

import React, { useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
} from "motion/react";
import { cn } from "@/lib/utils";

export function LinkPreview({
  children,
  imageSrc,
  caption,
  author,
  width = 232,
  height = 146,
  className,
  onClick,
}) {
  const [isOpen, setIsOpen] = useState(false);

  const springConfig = { stiffness: 120, damping: 16 };
  const x = useMotionValue(0);
  const translateX = useSpring(x, springConfig);

  const handleMouseMove = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const offsetX = event.clientX - rect.left;
    const offsetFromCenter = (offsetX - rect.width / 2) / 2;
    x.set(offsetFromCenter);
  };

  return (
    <span
      className="relative inline-block"
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => {
        setIsOpen(false);
        x.set(0);
      }}
      onMouseMove={handleMouseMove}
    >
      <button
        type="button"
        onClick={onClick}
        className={cn("inline-flex items-center cursor-pointer", className)}
      >
        {children}
      </button>

      <AnimatePresence>
        {isOpen && imageSrc ? (
          <motion.span
            initial={{ opacity: 0, y: 18, scale: 0.65 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              transition: {
                type: "spring",
                stiffness: 260,
                damping: 20,
              },
            }}
            exit={{ opacity: 0, y: 14, scale: 0.7 }}
            style={{
              x: translateX,
              width,
            }}
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-full mb-3 z-40 block rounded-[10px] bg-[#f3f6f4] p-1.5 border border-[#dcdbd7] shadow-[0_20px_48px_rgba(0,0,0,0.18)]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageSrc}
              width={width}
              height={height}
              alt={caption || "Preview frame"}
              className="w-full rounded-[6px] object-cover block"
              style={{ height }}
            />
            {author || caption ? (
              <span className="flex items-center justify-between gap-2 px-1 pt-1.5 pb-0.5">
                <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#111113] truncate">
                  {author || "Gallery"}
                </span>
                {caption ? (
                  <span className="font-sans text-[10px] font-normal text-[#6b6b6b] truncate max-w-[125px]">
                    {caption}
                  </span>
                ) : null}
              </span>
            ) : null}
          </motion.span>
        ) : null}
      </AnimatePresence>
    </span>
  );
}
