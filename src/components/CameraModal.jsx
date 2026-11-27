"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { GlowingButton, GlowingEffect } from "@/components/ui/glowing-effect";
import { useLenis } from "./LenisProvider";

export default function CameraModal({ isOpen, onClose, onSaved }) {
  const lenis = useLenis();
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  const [facingMode, setFacingMode] = useState("environment");
  const [cameraError, setCameraError] = useState("");
  const [cameraReady, setCameraReady] = useState(false);

  const [capturedBlob, setCapturedBlob] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [author, setAuthor] = useState("");
  const [caption, setCaption] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, []);

  const startCamera = useCallback(
    async (mode) => {
      stopCamera();
      setCameraError("");

      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setCameraError(
          "Camera stream is unavailable in this browser. You can still upload a photo below."
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraReady(true);
      } catch {
        setCameraError(
          "Camera permission was declined or no camera was found. Choose an image from your device instead."
        );
      }
    },
    [stopCamera]
  );

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }

    lenis?.stop();

    if (!previewUrl) {
      startCamera(facingMode);
    }

    const onKeyDown = (e) => {
      if (e.key === "Escape" && !isSaving) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      stopCamera();
      lenis?.start();
    };
  }, [isOpen, facingMode, previewUrl, isSaving, startCamera, stopCamera, onClose, lenis]);

  // Clean up object URLs on change/unmount
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (facingMode === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        setCapturedBlob(blob);
        setPreviewUrl(url);
        setSaveError("");
        stopCamera();
      },
      "image/jpeg",
      0.92
    );
  };

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setSaveError("Please choose a valid image file.");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setCapturedBlob(file);
    setPreviewUrl(URL.createObjectURL(file));
    setSaveError("");
    stopCamera();
  };

  const handleRetake = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setCapturedBlob(null);
    setPreviewUrl("");
    setSaveError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleClose = () => {
    if (isSaving) return;
    handleRetake();
    setAuthor("");
    setCaption("");
    onClose();
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!capturedBlob || isSaving) return;

    setIsSaving(true);
    setSaveError("");

    try {
      const formData = new FormData();
      formData.append(
        "file",
        capturedBlob,
        capturedBlob.name || `frame-${Date.now()}.jpg`
      );
      formData.append("author", author.trim() || "Anonymous");
      formData.append("caption", caption.trim());

      const res = await fetch("/api/photos", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to save image.");
      }

      onSaved?.(data.photo);
      handleRetake();
      setAuthor("");
      setCaption("");
      onClose();
    } catch (err) {
      setSaveError(err.message || "Upload failed. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen ? (
        <motion.div
          key="camera-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          onClick={handleClose}
          role="dialog"
          aria-modal="true"
          aria-label="Capture a frame for the public gallery"
          className="fixed inset-0 z-50 bg-[#111113]/40 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.985 }}
            transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[660px] bg-[#f1f0ed] border border-[#dcdbd7] rounded-[6px] shadow-[0_24px_70px_rgba(0,0,0,0.18)] overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#dcdbd7]">
              <div className="flex items-center gap-3">
                <span className="inline-block w-2 h-2 rounded-full bg-[#111113]" />
                <span className="mono-label text-[#111113]">
                  {previewUrl ? "REVIEW FRAME" : "CAMERA SHUTTER"}
                </span>
              </div>
              <GlowingButton
                onClick={handleClose}
                disabled={isSaving}
                buttonClassName="px-3 py-1.5"
              >
                CLOSE [ESC]
              </GlowingButton>
            </div>

            {/* Body */}
            <div className="p-5 sm:p-6 space-y-5">
              {/* Viewfinder / Preview */}
              <div className="relative w-full aspect-[16/10] bg-[#e5e3de] rounded-[6px] overflow-hidden">
                {previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewUrl}
                    alt="Captured preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <>
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      autoPlay
                      className={`w-full h-full object-cover transition-opacity duration-300 ${
                        cameraReady ? "opacity-100" : "opacity-0"
                      } ${facingMode === "user" ? "-scale-x-100" : ""}`}
                    />
                    {/* Minimal viewfinder corner ticks */}
                    {cameraReady ? (
                      <div className="pointer-events-none absolute inset-4">
                        <span className="absolute top-0 left-0 w-3 h-3 border-t border-l border-[#f1f0ed]/75" />
                        <span className="absolute top-0 right-0 w-3 h-3 border-t border-r border-[#f1f0ed]/75" />
                        <span className="absolute bottom-0 left-0 w-3 h-3 border-b border-l border-[#f1f0ed]/75" />
                        <span className="absolute bottom-0 right-0 w-3 h-3 border-b border-r border-[#f1f0ed]/75" />
                      </div>
                    ) : null}
                    {!cameraReady ? (
                      <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center gap-3">
                        <span className="mono-label text-[#6b6b6b]">
                          {cameraError ? "VIEWFINDER OFFLINE" : "OPENING LENS…"}
                        </span>
                        {cameraError ? (
                          <p className="text-[13px] text-[#6b6b6b] max-w-[380px]">
                            {cameraError}
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileSelect}
                className="hidden"
              />

              {previewUrl ? (
                <form onSubmit={handleSave} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block space-y-1.5">
                      <span className="mono-label text-[#6b6b6b] block">
                        CAPTURED BY
                      </span>
                      <input
                        type="text"
                        value={author}
                        onChange={(e) => setAuthor(e.target.value)}
                        maxLength={40}
                        placeholder="Anonymous"
                        className="w-full bg-transparent border-b border-[#dcdbd7] focus:border-[#111113] py-1.5 text-[14px] text-[#111113] placeholder:text-[#6b6b6b]/60 focus:outline-none transition-colors"
                      />
                    </label>
                    <label className="block space-y-1.5">
                      <span className="mono-label text-[#6b6b6b] block">
                        NOTE (OPTIONAL)
                      </span>
                      <input
                        type="text"
                        value={caption}
                        onChange={(e) => setCaption(e.target.value)}
                        maxLength={120}
                        placeholder="Quiet street, late afternoon"
                        className="w-full bg-transparent border-b border-[#dcdbd7] focus:border-[#111113] py-1.5 text-[14px] text-[#111113] placeholder:text-[#6b6b6b]/60 focus:outline-none transition-colors"
                      />
                    </label>
                  </div>

                  {saveError ? (
                    <p className="text-[13px] text-[#111113] border-l-2 border-[#111113] pl-3">
                      {saveError}
                    </p>
                  ) : null}

                  <div className="flex items-center justify-between pt-2">
                    <GlowingButton
                      onClick={handleRetake}
                      disabled={isSaving}
                      buttonClassName="px-3.5 py-2"
                    >
                      ← RETAKE
                    </GlowingButton>

                    <GlowingButton
                      type="submit"
                      surface="ink"
                      disabled={isSaving}
                      buttonClassName="px-5 py-2.5"
                    >
                      {isSaving ? "SAVING TO GALLERY…" : "SAVE TO GALLERY"}
                    </GlowingButton>
                  </div>
                </form>
              ) : (
                <div className="flex items-center justify-between pt-1">
                  <GlowingButton
                    onClick={() =>
                      setFacingMode((m) =>
                        m === "environment" ? "user" : "environment"
                      )
                    }
                    disabled={!cameraReady}
                    buttonClassName="px-3.5 py-2"
                  >
                    FLIP LENS
                  </GlowingButton>

                  {/* Shutter trigger */}
                  <div
                    className={`relative rounded-full border border-[#dcdbd7] p-[2px] ${
                      !cameraReady ? "opacity-40" : ""
                    }`}
                  >
                    <GlowingEffect
                      spread={40}
                      glow={true}
                      disabled={!cameraReady}
                      proximity={64}
                      inactiveZone={0.01}
                      borderWidth={2}
                    />
                    <motion.button
                      type="button"
                      onClick={handleCapture}
                      disabled={!cameraReady}
                      whileTap={{ scale: 0.92 }}
                      aria-label="Take photo"
                      className="relative z-10 w-14 h-14 rounded-full border border-[#111113] bg-[#f1f0ed] p-1 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                    >
                      <span className="w-full h-full rounded-full bg-[#111113] transition-transform" />
                    </motion.button>
                  </div>

                  <GlowingButton
                    onClick={() => fileInputRef.current?.click()}
                    buttonClassName="px-3.5 py-2"
                  >
                    CHOOSE FILE
                  </GlowingButton>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
