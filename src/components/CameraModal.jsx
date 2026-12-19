"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { GlowingButton, GlowingEffect } from "@/components/ui/glowing-effect";
import { useLenis } from "./LenisProvider";

const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|heic|heif|avif|bmp|tiff?)$/i;
const NON_IMAGE_EXT_RE = /\.(pdf|mp4|mov|avi|mkv|webm|mp3|wav|txt|json|zip|doc|docx)$/i;
const MAX_UPLOAD_BYTES = 3.5 * 1024 * 1024; // Keeps uploads safely below serverless 4.5 MB caps
const MAX_RAW_FALLBACK_BYTES = 12 * 1024 * 1024;

function isLikelyImageFile(file) {
  if (!file) return false;
  if (file.type && file.type.startsWith("image/")) return true;
  if (!file.type || file.type === "application/octet-stream") {
    if (file.name && NON_IMAGE_EXT_RE.test(file.name)) return false;
    return true;
  }
  return false;
}

function canvasToJpegBlob(canvas, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/jpeg", quality);
  });
}

function loadImageElement(blob) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new window.Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not decode image."));
    };
    img.src = objectUrl;
  });
}

async function decodeImageSource(file) {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close?.(),
      };
    } catch {
      // Fall back to <img> decoding below
    }
  }

  const img = await loadImageElement(file);
  return {
    source: img,
    width: img.naturalWidth || img.width,
    height: img.naturalHeight || img.height,
    cleanup: () => {},
  };
}

async function prepareUploadBlob(file) {
  const baseName = (file.name || `frame-${Date.now()}`).replace(/\.[^.]+$/, "");
  const jpegFilename = `${baseName}.jpg`;

  try {
    const decoded = await decodeImageSource(file);
    try {
      const { source, width, height } = decoded;
      if (!width || !height) {
        throw new Error("Invalid image dimensions.");
      }

      const attempts = [
        { maxDim: 2048, quality: 0.88 },
        { maxDim: 1600, quality: 0.82 },
        { maxDim: 1280, quality: 0.76 },
      ];

      let bestBlob = null;
      for (const { maxDim, quality } of attempts) {
        const scale = Math.min(1, maxDim / Math.max(width, height));
        const targetW = Math.max(1, Math.round(width * scale));
        const targetH = Math.max(1, Math.round(height * scale));

        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) break;

        ctx.drawImage(source, 0, 0, targetW, targetH);
        const blob = await canvasToJpegBlob(canvas, quality);
        if (blob) {
          bestBlob = blob;
          if (blob.size <= MAX_UPLOAD_BYTES) {
            return { blob, filename: jpegFilename };
          }
        }
      }

      if (bestBlob && bestBlob.size <= MAX_RAW_FALLBACK_BYTES) {
        return { blob: bestBlob, filename: jpegFilename };
      }
    } finally {
      decoded.cleanup();
    }
  } catch {
    // Browser could not decode (e.g. HEIC on Android Chrome); copy raw bytes into memory
  }

  if (file.size > MAX_RAW_FALLBACK_BYTES) {
    throw new Error("Image exceeds the 12 MB size limit.");
  }

  // Only allow raw un-decoded fallback if the file actually identifies as an image
  const hasImageMime = Boolean(file.type && file.type.startsWith("image/"));
  const hasImageExt = Boolean(file.name && IMAGE_EXT_RE.test(file.name));
  if (!hasImageMime && !hasImageExt) {
    throw new Error("Please choose a valid image file.");
  }

  // Copy bytes into a fresh in-memory Blob so mobile content:// URIs never expire before upload
  const buffer = await file.arrayBuffer();
  const safeType =
    file.type && file.type.startsWith("image/") ? file.type : "image/jpeg";
  const fallbackBlob = new Blob([buffer], { type: safeType });
  return {
    blob: fallbackBlob,
    filename: file.name || jpegFilename,
  };
}

export default function CameraModal({ isOpen, onClose, onSaved }) {
  const lenis = useLenis();
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);
  const cameraSessionRef = useRef(0);
  const pickingFileRef = useRef(false);

  const [facingMode, setFacingMode] = useState("environment");
  const [cameraError, setCameraError] = useState("");
  const [cameraReady, setCameraReady] = useState(false);

  const [capturedBlob, setCapturedBlob] = useState(null);
  const [capturedFilename, setCapturedFilename] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [author, setAuthor] = useState("");
  const [caption, setCaption] = useState("");
  const [isPreparing, setIsPreparing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const isSavingRef = useRef(false);
  isSavingRef.current = isSaving;
  const isPreparingRef = useRef(false);
  isPreparingRef.current = isPreparing;
  const previewUrlRef = useRef("");
  previewUrlRef.current = previewUrl;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const stopCamera = useCallback(() => {
    cameraSessionRef.current += 1;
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
      const sessionId = cameraSessionRef.current;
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

        // If modal closed, switched to file picker, or preview appeared while awaiting permission, release immediately
        if (
          sessionId !== cameraSessionRef.current ||
          pickingFileRef.current ||
          previewUrlRef.current
        ) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        if (sessionId === cameraSessionRef.current) {
          setCameraReady(true);
        }
      } catch {
        if (sessionId === cameraSessionRef.current) {
          setCameraError(
            "Camera permission was declined or no camera was found. Choose an image from your device instead."
          );
        }
      }
    },
    [stopCamera]
  );

  const hasPreview = Boolean(previewUrl);

  useEffect(() => {
    if (!isOpen) {
      pickingFileRef.current = false;
      stopCamera();
      return;
    }

    lenis?.stop();

    if (!hasPreview && !pickingFileRef.current) {
      startCamera(facingMode);
    }

    const onKeyDown = (e) => {
      if (
        e.key === "Escape" &&
        !isSavingRef.current &&
        !isPreparingRef.current
      ) {
        onCloseRef.current?.();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      stopCamera();
      lenis?.start();
    };
  }, [isOpen, facingMode, hasPreview, startCamera, stopCamera, lenis]);

  // If the user backs out of the mobile camera / file picker without picking a file, restore WebRTC viewfinder
  useEffect(() => {
    if (!isOpen) return;

    const handleWindowFocus = () => {
      if (!pickingFileRef.current) return;
      setTimeout(() => {
        if (
          pickingFileRef.current &&
          !previewUrlRef.current &&
          !isPreparingRef.current
        ) {
          pickingFileRef.current = false;
          startCamera(facingMode);
        }
      }, 450);
    };

    window.addEventListener("focus", handleWindowFocus);
    return () => window.removeEventListener("focus", handleWindowFocus);
  }, [isOpen, facingMode, startCamera]);

  // Clean up object URLs on change/unmount
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleCapture = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight || isPreparing) return;

    setIsPreparing(true);
    setSaveError("");

    try {
      const srcW = video.videoWidth;
      const srcH = video.videoHeight;
      const scale = Math.min(1, 1920 / Math.max(srcW, srcH));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(srcW * scale));
      canvas.height = Math.max(1, Math.round(srcH * scale));

      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Unable to capture camera frame.");

      if (facingMode === "user") {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const blob = await canvasToJpegBlob(canvas, 0.88);
      if (!blob) throw new Error("Unable to encode camera frame.");

      const url = URL.createObjectURL(blob);
      setCapturedBlob(blob);
      setCapturedFilename(`frame-${Date.now()}.jpg`);
      setPreviewUrl(url);
      stopCamera();
    } catch (err) {
      setSaveError(err?.message || "Could not capture frame. Please try again.");
    } finally {
      setIsPreparing(false);
    }
  };

  const handleChooseFileClick = () => {
    if (isPreparing || isSaving) return;
    setSaveError("");
    pickingFileRef.current = true;
    // Release active WebRTC camera stream first so mobile OS camera intent doesn't collide with it
    stopCamera();
    fileInputRef.current?.click();
  };

  const handleFileSelect = async (e) => {
    pickingFileRef.current = false;
    const inputEl = e.target;
    const file = inputEl.files?.[0];

    if (!file) {
      inputEl.value = "";
      if (!previewUrlRef.current) {
        startCamera(facingMode);
      }
      return;
    }

    if (!isLikelyImageFile(file)) {
      inputEl.value = "";
      setSaveError("Please choose a valid image file.");
      if (!previewUrlRef.current) {
        startCamera(facingMode);
      }
      return;
    }

    setIsPreparing(true);
    setSaveError("");
    stopCamera();

    try {
      const { blob, filename } = await prepareUploadBlob(file);
      const nextPreviewUrl = URL.createObjectURL(blob);
      setCapturedBlob(blob);
      setCapturedFilename(filename);
      setPreviewUrl(nextPreviewUrl);
    } catch (err) {
      setSaveError(
        err?.message || "Unable to read the selected image. Please try again."
      );
      if (!previewUrlRef.current) {
        startCamera(facingMode);
      }
    } finally {
      inputEl.value = "";
      setIsPreparing(false);
    }
  };

  const handleFileCancel = () => {
    pickingFileRef.current = false;
    if (!previewUrlRef.current && !isPreparingRef.current) {
      startCamera(facingMode);
    }
  };

  const handleRetake = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setCapturedBlob(null);
    setCapturedFilename("");
    setPreviewUrl("");
    setSaveError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleClose = () => {
    if (isSaving || isPreparing) return;
    pickingFileRef.current = false;
    handleRetake();
    setAuthor("");
    setCaption("");
    onClose();
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!capturedBlob || isSaving || isPreparing) return;

    setIsSaving(true);
    setSaveError("");

    try {
      const formData = new FormData();
      formData.append(
        "file",
        capturedBlob,
        capturedFilename || capturedBlob.name || `frame-${Date.now()}.jpg`
      );
      formData.append("author", author.trim() || "Anonymous");
      formData.append("caption", caption.trim());

      const res = await fetch("/api/photos", {
        method: "POST",
        body: formData,
      });

      const rawText = await res.text();
      let data = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = {};
      }

      if (!res.ok) {
        throw new Error(
          data.error ||
            (res.status === 413
              ? "Image is too large to upload. Try retaking or choosing a smaller photo."
              : `Unable to save image (${res.status}).`)
        );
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
            className="w-full max-w-[660px] bg-[#f3f6f4] border border-[#dcdbd7] rounded-[6px] shadow-[0_24px_70px_rgba(0,0,0,0.18)] overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#dcdbd7]">
              <div className="flex items-center gap-3">
                <span className="inline-block w-2 h-2 rounded-full bg-[#111113]" />
                <span className="mono-label text-[#111113]">
                  {isPreparing
                    ? "PREPARING FRAME"
                    : previewUrl
                      ? "REVIEW FRAME"
                      : "CAMERA SHUTTER"}
                </span>
              </div>
              <GlowingButton
                onClick={handleClose}
                disabled={isSaving || isPreparing}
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
                      className={`w-full h-full object-cover transition-opacity duration-300 ${cameraReady ? "opacity-100" : "opacity-0"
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
                          {isPreparing
                            ? "PREPARING FRAME…"
                            : cameraError
                              ? "VIEWFINDER OFFLINE"
                              : "OPENING LENS…"}
                        </span>
                        {!isPreparing && cameraError ? (
                          <p className="text-[13px] text-[#6b6b6b] max-w-[380px]">
                            {cameraError}
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </>
                )}

                {isPreparing && previewUrl ? (
                  <div className="absolute inset-0 bg-[#111113]/35 backdrop-blur-xs flex items-center justify-center">
                    <span className="mono-label text-[#f1f0ed]">
                      PREPARING FRAME…
                    </span>
                  </div>
                ) : null}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileSelect}
                onCancel={handleFileCancel}
                className="hidden"
              />

              {saveError && !previewUrl ? (
                <p className="text-[13px] text-[#111113] border-l-2 border-[#111113] pl-3">
                  {saveError}
                </p>
              ) : null}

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
                      disabled={isSaving || isPreparing}
                      buttonClassName="px-3.5 py-2"
                    >
                      ← RETAKE
                    </GlowingButton>

                    <GlowingButton
                      type="submit"
                      surface="ink"
                      disabled={isSaving || isPreparing}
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
                    disabled={!cameraReady || isPreparing}
                    buttonClassName="px-3.5 py-2"
                  >
                    FLIP LENS
                  </GlowingButton>

                  {/* Shutter trigger */}
                  <div
                    className={`relative rounded-full border border-[#dcdbd7] p-[2px] ${!cameraReady || isPreparing ? "opacity-40" : ""
                      }`}
                  >
                    <GlowingEffect
                      spread={40}
                      glow={true}
                      disabled={!cameraReady || isPreparing}
                      proximity={64}
                      inactiveZone={0.01}
                      borderWidth={2}
                    />
                    <motion.button
                      type="button"
                      onClick={handleCapture}
                      disabled={!cameraReady || isPreparing}
                      whileTap={{ scale: 0.92 }}
                      aria-label="Take photo"
                      className="relative z-10 w-14 h-14 rounded-full border border-[#111113] bg-[#f3f6f4] p-1 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                    >
                      <span className="w-full h-full rounded-full bg-[#111113] transition-transform" />
                    </motion.button>
                  </div>

                  <GlowingButton
                    onClick={handleChooseFileClick}
                    disabled={isPreparing || isSaving}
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
