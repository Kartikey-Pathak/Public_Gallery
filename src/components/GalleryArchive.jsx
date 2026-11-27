"use client";

import { useMemo, useState } from "react";
import { LayoutGrid } from "@/components/ui/layout-grid";
import { GlowingButton } from "@/components/ui/glowing-effect";

function formatShortDate(iso) {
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

function getBentoSpan(index, total) {
  if (total === 1) return "md:col-span-3";
  if (total === 3 && index < 3) return "md:col-span-1";

  const pos = index % 4;
  const isLast = index === total - 1;

  if (isLast && pos === 0) return "md:col-span-3";
  if (isLast && pos === 2) return "md:col-span-2";

  return pos === 0 || pos === 3 ? "md:col-span-2" : "col-span-1";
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

  const cards = useMemo(
    () =>
      visiblePhotos.map((photo, idx) => ({
        id: photo.id,
        thumbnail: photo.url,
        alt: photo.caption || `Captured by ${photo.author || "Anonymous"}`,
        className: getBentoSpan(idx, visiblePhotos.length),
        preview: (
          <div className="space-y-1.5">
            {photo.caption ? (
              <p className="text-[16px] sm:text-[18px] leading-snug font-medium text-[#f1f0ed] line-clamp-1">
                {photo.caption}
              </p>
            ) : null}
            <div className="flex items-baseline justify-between gap-3">
              <span className="mono-label text-[#f1f0ed]/90 truncate">
                {photo.author || "Anonymous"}
              </span>
              <span className="mono-label text-[#f1f0ed]/70 shrink-0">
                {photo.isStarter ? "CURATED" : formatShortDate(photo.createdAt)}
              </span>
            </div>
          </div>
        ),
        content: (closeExpanded) => (
          <div className="space-y-2.5 text-[#f1f0ed]">
            <div className="flex items-center gap-3">
              <span className="mono-label text-[#f1f0ed]/75">
                {photo.isStarter ? "CURATED ARCHIVE" : "VISITOR CAPTURE"}
              </span>
              <span className="mono-label text-[#f1f0ed]/60">
                {formatShortDate(photo.createdAt)}
              </span>
            </div>

            <p className="text-[22px] sm:text-[30px] leading-[1.15] tracking-[-0.02em] font-medium">
              {photo.author || "Anonymous"}
            </p>

            {photo.caption ? (
              <p className="text-[14px] sm:text-[15px] text-[#f1f0ed]/80 max-w-lg leading-relaxed">
                {photo.caption}
              </p>
            ) : null}

            <div className="pt-1">
              <GlowingButton
                surface="glass"
                onClick={(e) => {
                  e.stopPropagation();
                  closeExpanded?.();
                  onSelectPhoto?.(photo);
                }}
                buttonClassName="px-3.5 py-1.5"
              >
                INSPECT FULL FRAME →
              </GlowingButton>
            </div>
          </div>
        ),
      })),
    [visiblePhotos, onSelectPhoto]
  );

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

      {/* Interactive Bento Layout Grid */}
      <LayoutGrid cards={cards} />
    </section>
  );
}
