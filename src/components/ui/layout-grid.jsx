"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";
import { GlowingButton } from "@/components/ui/glowing-effect";
import { useLenis } from "@/components/LenisProvider";

export function LayoutGrid({ cards = [] }) {
  const lenis = useLenis();
  const [selected, setSelected] = useState(null);
  const [lastSelected, setLastSelected] = useState(null);
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleClick = (card) => {
    setHoveredIndex(null);
    setLastSelected(selected);
    setSelected(card);
  };

  const handleClose = () => {
    setHoveredIndex(null);
    setLastSelected(selected);
    setSelected(null);
  };

  useEffect(() => {
    if (!selected) return;
    lenis?.stop();

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setLastSelected(selected);
        setSelected(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      lenis?.start();
    };
  }, [selected, lenis]);

  return (
    <>
      <div className="w-full grid grid-cols-1 md:grid-cols-3 auto-rows-[240px] sm:auto-rows-[280px] md:auto-rows-[320px] gap-4 sm:gap-5 relative">
        {cards.map((card, index) => {
          const isSelected = selected?.id === card.id;
          const wasSelected = lastSelected?.id === card.id;
          const isFocused = hoveredIndex === index;
          const isDimmed =
            hoveredIndex !== null && hoveredIndex !== index && !selected;

          return (
            <div key={card.id} className={cn(card.className, "relative h-full")}>
              {isSelected ? (
                <div
                  aria-hidden="true"
                  className="h-full w-full rounded-[6px] bg-[#e5e3de]/50"
                />
              ) : (
                <motion.div
                  onClick={() => handleClick(card)}
                  onMouseEnter={() => setHoveredIndex(index)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  layoutId={`card-${card.id}`}
                  animate={{ scale: isDimmed ? 0.98 : 1 }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className={cn(
                    "group relative h-full w-full overflow-hidden rounded-[6px] bg-[#e5e3de] shadow-[0_10px_30px_rgba(0,0,0,0.09),0_2px_6px_rgba(0,0,0,0.05)] cursor-pointer transition-[filter,opacity] duration-300 ease-out",
                    isDimmed && "blur-sm opacity-80",
                    wasSelected ? "z-30" : "z-10"
                  )}
                >
                  <ImageComponent card={card} isSelected={false} />

                  {card.preview ? (
                    <div
                      className={cn(
                        "pointer-events-none absolute inset-0 flex items-end p-5 bg-gradient-to-t from-[#111113]/75 via-[#111113]/25 to-transparent transition-opacity duration-300 z-20",
                        isFocused ? "opacity-100" : "opacity-0"
                      )}
                    >
                      <div className="w-full">{card.preview}</div>
                    </div>
                  ) : null}
                </motion.div>
              )}
            </div>
          );
        })}
      </div>

      {mounted
        ? createPortal(
            <AnimatePresence>
              {selected ? (
                <div
                  key="layout-grid-portal"
                  className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8"
                >
                  {/* Backdrop */}
                  <motion.div
                    onClick={handleClose}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.25 }}
                    className="fixed inset-0 bg-[#111113]/45 backdrop-blur-xs cursor-pointer"
                  />

                  {/* Always viewport-centered expanded card */}
                  <motion.div
                    layoutId={`card-${selected.id}`}
                    transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                    onClick={(e) => e.stopPropagation()}
                    className="relative z-10 w-[92vw] max-w-[860px] h-[66vh] max-h-[580px] overflow-hidden rounded-[6px] bg-[#e5e3de] shadow-[0_28px_80px_rgba(0,0,0,0.3)]"
                  >
                    <SelectedCard selected={selected} onClose={handleClose} />
                    <ImageComponent card={selected} isSelected={true} />
                  </motion.div>
                </div>
              ) : null}
            </AnimatePresence>,
            document.body
          )
        : null}
    </>
  );
}

function ImageComponent({ card, isSelected }) {
  return (
    <motion.img
      layoutId={`image-${card.id}-image`}
      src={card.thumbnail}
      alt={card.alt || "Captured archive frame"}
      loading="lazy"
      decoding="async"
      className={cn(
        "object-cover object-center absolute inset-0 h-full w-full transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]",
        !isSelected && "group-hover:scale-[1.03]"
      )}
    />
  );
}

function SelectedCard({ selected, onClose }) {
  return (
    <div className="pointer-events-none absolute inset-0 bg-transparent h-full w-full flex flex-col justify-between rounded-[6px] z-[60]">
      <div className="flex justify-end p-4 sm:p-5 relative z-20">
        <GlowingButton
          surface="glass"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="pointer-events-auto"
          buttonClassName="px-3 py-1.5"
        >
          CLOSE [ESC]
        </GlowingButton>
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.65 }}
        exit={{ opacity: 0 }}
        className="pointer-events-none absolute inset-0 h-full w-full bg-gradient-to-t from-[#111113] via-[#111113]/35 to-transparent z-10"
      />

      <motion.div
        layoutId={`content-${selected?.id}`}
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 16 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-auto relative px-6 sm:px-8 pb-6 sm:pb-7 z-20"
      >
        {typeof selected?.content === "function"
          ? selected.content(onClose)
          : selected?.content}
      </motion.div>
    </div>
  );
}
