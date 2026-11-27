"use client";

import { useCallback, useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { STARTER_FRAMES } from "@/lib/starterFrames";
import { GlowingButton } from "@/components/ui/glowing-effect";
import { FlipWords } from "@/components/ui/flip-words";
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

const HERO_WORDS = [
  "paused for.",
  "waited for.",
  "held onto.",
  "returned to.",
  "noticed.",
];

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
    return [...communityPhotos, ...STARTER_FRAMES];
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
      <header
        className={`fixed top-0 inset-x-0 pointer-events-none px-5 sm:px-10 py-5 flex items-center justify-between transition-opacity duration-200 ${
          isCameraOpen || selectedPhoto
            ? "z-30 opacity-0"
            : "z-[2147483647] opacity-100"
        }`}
      >
        <span className="mono-label text-[#111113] pointer-events-auto">
          GALLERY
        </span>

        <GlowingButton
          onClick={() => setIsCameraOpen(true)}
          className={`pointer-events-auto ${
            isCameraOpen || selectedPhoto ? "" : "z-[2147483647]"
          }`}
        >
          <CameraIcon />
          <span>CAMERA</span>
        </GlowingButton>
      </header>

      <main className="flex-1">
        {/* Hero Section with Centered Headline + 3D Grabbable Circular Ring */}
        <section className="relative min-h-[100svh] flex flex-col justify-between pt-20 sm:pt-24 pb-8 sm:pb-10 overflow-x-clip">
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            className="text-center max-w-[680px] mx-auto px-4 sm:px-8 space-y-2.5 sm:space-y-3"
          >
            <h1 className="text-[36px] sm:text-[54px] md:text-[64px] leading-[1.04] tracking-[-0.025em] font-medium text-[#111113]">
              Places people
              <br />
              <span className="relative inline-flex justify-center min-h-[1.08em]">
                <FlipWords
                  words={HERO_WORDS}
                  duration={3200}
                  className="font-serif-italic font-normal text-[#111113]"
                />
              </span>
            </h1>
            <div className="flex flex-wrap items-center justify-center gap-3 text-[13px] sm:text-[14px] text-[#6b6b6b]">
              <span>A public gallery of quiet frames.</span>
              <GlowingButton
                onClick={() => setIsCameraOpen(true)}
                buttonClassName="px-3 py-1.5"
              >
                Leave yours →
              </GlowingButton>
            </div>
          </motion.div>

          {/* 3D Circular Grabbable + Scroll-Driven Gallery */}
          <div className="my-auto py-2 sm:py-4 w-full">
            <CircularRing3D
              photos={displayPhotos}
              focusTrigger={ringFocusTrigger}
              onSelectPhoto={(photo) => setSelectedPhotoId(photo.id)}
            />
          </div>

          {/* Quiet Hero Footer Hint */}
          <div className="max-w-[1280px] w-full mx-auto px-5 sm:px-10 flex items-center justify-between">
            <span className="mono-label text-[#6b6b6b]">
              {String(communityPhotos.length).padStart(2, "0")} VISITOR{" "}
              {communityPhotos.length === 1 ? "FRAME" : "FRAMES"}
            </span>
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
              buttonClassName="px-3 py-1.5"
            >
              SCROLL ↓
            </GlowingButton>
          </div>
        </section>

        {/* Scroll-revealed Editorial Statement */}
        <ScrollStatement
          photos={displayPhotos}
          onSelectPhoto={(photo) => setSelectedPhotoId(photo.id)}
        />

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
