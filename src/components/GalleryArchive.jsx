"use client";

import { useState } from "react";
import { motion } from "motion/react";

function formatShortDate(iso) {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export default function GalleryArchive({
  photos = [],
  communityCount = 0,
  onSelectPhoto,
  onOpenCamera,
}) {
  const [filter, setFilter] = useState("all");

  const visiblePhotos =
    filter === "community"
      ? photos.filter((p) => !p.isStarter)
      : photos;

  return (
    <section
      id="archive"
      aria-label="Public gallery archive"
      className="max-w-[1280px] mx-auto px-6 sm:px-16 lg:px-20 pb-28 sm:pb-36"
    >
      {/* Archive Header */}
      <div className="border-t border-[#dcdbd7] pt-10 pb-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="mono-label text-[#111113]">PUBLIC ARCHIVE</span>
          <span className="mono-label text-[#6b6b6b]">
            {String(visiblePhotos.length).padStart(2, "0")} FRAMES
          </span>
        </div>

        <div className="flex items-center gap-5">
          {communityCount > 0 ? (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setFilter("all")}
                className={`mono-label cursor-pointer transition-colors ${
                  filter === "all"
                    ? "text-[#111113] underline underline-offset-4"
                    : "text-[#6b6b6b] hover:text-[#111113]"
                }`}
              >
                ALL
              </button>
              <button
                type="button"
                onClick={() => setFilter("community")}
                className={`mono-label cursor-pointer transition-colors ${
                  filter === "community"
                    ? "text-[#111113] underline underline-offset-4"
                    : "text-[#6b6b6b] hover:text-[#111113]"
                }`}
              >
                COMMUNITY ({communityCount})
              </button>
            </div>
          ) : null}

          <button
            type="button"
            onClick={onOpenCamera}
            className="mono-label text-[#111113] border border-[#dcdbd7] hover:border-[#111113] px-3.5 py-2 rounded-full transition-colors cursor-pointer"
          >
            + CAPTURE FRAME
          </button>
        </div>
      </div>

      {/* Editorial Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10">
        {visiblePhotos.map((photo, idx) => (
          <motion.button
            key={photo.id}
            type="button"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{
              duration: 0.6,
              delay: (idx % 3) * 0.06,
              ease: [0.22, 1, 0.36, 1],
            }}
            onClick={() => onSelectPhoto?.(photo)}
            className="group text-left focus:outline-none cursor-pointer"
          >
            <div className="aspect-[16/10] w-full rounded-[6px] overflow-hidden bg-[#e5e3de] shadow-[0_10px_30px_rgba(0,0,0,0.1),0_2px_6px_rgba(0,0,0,0.05)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.url}
                alt={photo.caption || `Captured by ${photo.author}`}
                loading="lazy"
                className="w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
              />
            </div>

            <div className="mt-3 flex items-baseline justify-between gap-3">
              <span className="mono-label text-[#111113] truncate">
                {photo.author || "Anonymous"}
              </span>
              <span className="mono-label text-[#6b6b6b] shrink-0">
                {photo.isStarter ? "CURATED" : formatShortDate(photo.createdAt)}
              </span>
            </div>

            {photo.caption ? (
              <p className="mt-1 text-[13px] text-[#6b6b6b] line-clamp-1">
                {photo.caption}
              </p>
            ) : null}
          </motion.button>
        ))}
      </div>
    </section>
  );
}
