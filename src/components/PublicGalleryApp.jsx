"use client";

import { useCallback, useMemo, useState } from "react";
import { STARTER_FRAMES } from "@/lib/starterFrames";
import { GlowingButton } from "@/components/ui/glowing-effect";
import HeroGalleryStage from "./HeroGalleryStage";
import ScrollStatement from "./ScrollStatement";
import GallerySpotlightSection from "./GallerySpotlightSection";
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
  const [communityPhotos, setCommunityPhotos] = useState(initialPhotos);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [selectedPhotoId, setSelectedPhotoId] = useState(null);
  const [selectedOriginRect, setSelectedOriginRect] = useState(null);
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

  const handleCloseCamera = useCallback(() => {
    setIsCameraOpen(false);
  }, []);

  const handleSavedPhoto = useCallback((newPhoto) => {
    if (!newPhoto) return;
    setCommunityPhotos((prev) => [newPhoto, ...prev]);
    setRingFocusTrigger((n) => n + 1);
  }, []);

  const handleSelectPhoto = useCallback((photo, rect) => {
    if (!photo) return;
    setSelectedPhotoId(photo.id);
    setSelectedOriginRect(
      rect
        ? {
            left: rect.left,
            top: rect.top,
            width: rect.width,
            height: rect.height,
          }
        : null
    );
  }, []);

  const handleCloseLightbox = useCallback(() => {
    setSelectedPhotoId(null);
  }, []);

  const handlePrevLightbox = useCallback(() => {
    if (displayPhotos.length < 2 || selectedIndex < 0) return;
    const prevIdx =
      (selectedIndex - 1 + displayPhotos.length) % displayPhotos.length;
    setSelectedOriginRect(null);
    setSelectedPhotoId(displayPhotos[prevIdx].id);
  }, [displayPhotos, selectedIndex]);

  const handleNextLightbox = useCallback(() => {
    if (displayPhotos.length < 2 || selectedIndex < 0) return;
    const nextIdx = (selectedIndex + 1) % displayPhotos.length;
    setSelectedOriginRect(null);
    setSelectedPhotoId(displayPhotos[nextIdx].id);
  }, [displayPhotos, selectedIndex]);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Minimal Floating Top Bar — no nav bar clutter */}
      <header
        className={`fixed top-0 inset-x-0 pointer-events-none px-5 sm:px-10 py-5 flex items-center justify-between transition-opacity duration-200 ${isCameraOpen || selectedPhoto
          ? "z-30 opacity-0"
          : "z-[2147483647] opacity-100"
          }`}
      >
        <span className="mono-label text-[#111113] pointer-events-auto">
          GALLERY
        </span>

        <GlowingButton
          onClick={() => setIsCameraOpen(true)}
          className={`pointer-events-auto ${isCameraOpen || selectedPhoto ? "" : "z-[2147483647]"
            }`}
        >
          <CameraIcon />
          <span>CAMERA</span>
        </GlowingButton>
      </header>

      <main className="flex-1">
        {/* Redesigned Depth-Field & Infinity Loop Hero */}
        <HeroGalleryStage
          photos={displayPhotos}
          focusTrigger={ringFocusTrigger}
          isPaused={Boolean(selectedPhoto) || isCameraOpen}
          onSelectPhoto={handleSelectPhoto}
        />

        {/* Scroll-revealed Cursive Description */}
        <div id="statement">
          <ScrollStatement />
        </div>

        {/* Gallery Wall Spotlight — Converging Text & Extending Zoom Shots */}
        <GallerySpotlightSection
          photos={displayPhotos}
          onSelectPhoto={handleSelectPhoto}
        />

        {/* Public Archive Grid */}
        <GalleryArchive
          photos={displayPhotos}
          communityCount={communityPhotos.length}
          onSelectPhoto={handleSelectPhoto}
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
        onClose={handleCloseCamera}
        onSaved={handleSavedPhoto}
      />

      {/* Clean Frame Lightbox */}
      <PhotoLightbox
        photo={selectedPhoto}
        originRect={selectedOriginRect}
        onClose={handleCloseLightbox}
        onPrev={handlePrevLightbox}
        onNext={handleNextLightbox}
        hasMultiple={displayPhotos.length > 1}
      />
    </div>
  );
}
