"use client";

import { useCallback, useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { STARTER_FRAMES } from "@/lib/starterFrames";
import { useLenis } from "./LenisProvider";
import CircularRing3D from "./CircularRing3D";
import ScrollStatement from "./ScrollStatement";
import GalleryArchive from "./GalleryArchive";
import CameraModal from "./CameraModal";
import PhotoLightbox from "./PhotoLightbox";
import VaultFooter from "./VaultFooter";

function CameraIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

export default function PublicGalleryApp({ initialPhotos = [] }) {
  const prefersReduced = useReducedMotion();
  const lenis = useLenis();
  const [communityPhotos, setCommunityPhotos] = useState(initialPhotos);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [selectedPhotoId, setSelectedPhotoId] = useState(null);
  const [ringFocusTrigger, setRingFocusTrigger] = useState(0);

  // Merge community captures first; keep starter frames until 8+ community frames exist
  const displayPhotos = useMemo(() => {
    if (communityPhotos.length >= 8) {
      return communityPhotos;
    }
    const needed = Math.max(0, 6 - communityPhotos.length);
    return [...communityPhotos, ...STARTER_FRAMES.slice(0, Math.max(needed, STARTER_FRAMES.length))];
  }, [communityPhotos]);

  const selectedIndex = useMemo(
    () => displayPhotos.findIndex((p) => p.id === selectedPhotoId),
    [displayPhotos, selectedPhotoId]
  );

  const selectedPhoto =
    selectedIndex >= 0 ? displayPhotos[selectedIndex] : null;

  const handleSavedPhoto = useCallback((newPhoto) => {
    if (!newPhoto) return;
    setCommunityPhotos((prev) => [newPhoto, ...prev]);
    setRingFocusTrigger((n) => n + 1);
  }, []);

  const handlePrevLightbox = useCallback(() => {
    if (displayPhotos.length < 2 || selectedIndex < 0) return;
    const prevIdx =
      (selectedIndex - 1 + displayPhotos.length) % displayPhotos.length;
    setSelectedPhotoId(displayPhotos[prevIdx].id);
  }, [displayPhotos, selectedIndex]);

  const handleNextLightbox = useCallback(() => {
    if (displayPhotos.length < 2 || selectedIndex < 0) return;
    const nextIdx = (selectedIndex + 1) % displayPhotos.length;
    setSelectedPhotoId(displayPhotos[nextIdx].id);
  }, [displayPhotos, selectedIndex]);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Minimal Floating Top Bar — no nav bar clutter */}
      <header className="fixed top-0 inset-x-0 z-30 pointer-events-none px-5 sm:px-10 py-5 flex items-center justify-between">
        <span className="mono-label text-[#111113] pointer-events-auto">
          THE-VAULT
        </span>

        <button
          type="button"
          onClick={() => setIsCameraOpen(true)}
          className="pointer-events-auto inline-flex items-center gap-2 mono-label text-[#111113] bg-[#f1f0ed]/90 backdrop-blur-xs border border-[#dcdbd7] hover:border-[#111113] px-3.5 py-2 rounded-full transition-colors cursor-pointer"
        >
          <CameraIcon />
          <span>CAMERA</span>
        </button>
      </header>

      <main className="flex-1">
        {/* Hero Section with Centered Headline + 3D Grabbable Circular Ring */}
        <section className="relative min-h-[100svh] flex flex-col justify-between pt-24 sm:pt-28 pb-10 px-4 sm:px-8">
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            className="text-center max-w-[680px] mx-auto space-y-3"
          >
            <h1 className="text-[40px] sm:text-[56px] md:text-[64px] leading-[1.04] tracking-[-0.025em] font-medium text-[#111113]">
              Places people
              <br />
              <span className="font-serif-italic font-normal">paused for.</span>
            </h1>
            <p className="text-[13px] sm:text-[14px] text-[#6b6b6b]">
              A public gallery of quiet frames.{" "}
              <button
                type="button"
                onClick={() => setIsCameraOpen(true)}
                className="text-[#111113] underline underline-offset-4 decoration-[#dcdbd7] hover:decoration-[#111113] transition-colors cursor-pointer"
              >
                Leave yours →
              </button>
            </p>
          </motion.div>

          {/* 3D Circular Grabbable + Scroll-Driven Gallery */}
          <div className="my-auto py-4">
            <CircularRing3D
              photos={displayPhotos}
              focusTrigger={ringFocusTrigger}
              onSelectPhoto={(photo) => setSelectedPhotoId(photo.id)}
            />
          </div>

          {/* Quiet Hero Footer Hint */}
          <div className="max-w-[1280px] w-full mx-auto px-2 sm:px-8 flex items-center justify-between">
            <span className="mono-label text-[#6b6b6b]">
              {String(communityPhotos.length).padStart(2, "0")} VISITOR{" "}
              {communityPhotos.length === 1 ? "FRAME" : "FRAMES"}
            </span>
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
              className="mono-label text-[#6b6b6b] hover:text-[#111113] transition-colors cursor-pointer"
            >
              SCROLL ↓
            </button>
          </div>
        </section>

        {/* Scroll-revealed Editorial Statement */}
        <ScrollStatement photos={displayPhotos} />

        {/* Public Archive Grid */}
        <GalleryArchive
          photos={displayPhotos}
          communityCount={communityPhotos.length}
          onSelectPhoto={(photo) => setSelectedPhotoId(photo.id)}
          onOpenCamera={() => setIsCameraOpen(true)}
        />
      </main>

      <VaultFooter
        communityCount={communityPhotos.length}
        totalCount={displayPhotos.length}
        onOpenCamera={() => setIsCameraOpen(true)}
      />

      {/* Camera Capture & Upload Modal */}
      <CameraModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onSaved={handleSavedPhoto}
      />

      {/* Clean Frame Lightbox */}
      <PhotoLightbox
        photo={selectedPhoto}
        onClose={() => setSelectedPhotoId(null)}
        onPrev={handlePrevLightbox}
        onNext={handleNextLightbox}
        hasMultiple={displayPhotos.length > 1}
      />
    </div>
  );
}
