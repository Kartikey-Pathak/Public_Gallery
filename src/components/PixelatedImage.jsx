"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useReducedMotion } from "motion/react";

function getMicroSeedUrl(url) {
  if (!url || typeof url !== "string") return null;
  if (url.startsWith("/")) return url;
  const marker = "/image/upload/";
  const idx = url.indexOf(marker);
  if (idx === -1 || !url.includes("res.cloudinary.com")) return null;
  const prefix = url.slice(0, idx + marker.length);
  const rest = url.slice(idx + marker.length);
  return `${prefix}w_48,c_limit,f_auto,q_25/${rest}`;
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Deterministic 2D hash for coherent organic cell thresholds
function hash2D(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2D(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);

  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
}

function sampleSeedToGrid(seedImg, cols, rows) {
  if (!seedImg || !seedImg.naturalWidth || !seedImg.naturalHeight) return null;
  try {
    const off = document.createElement("canvas");
    off.width = cols;
    off.height = rows;
    const ctx = off.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;

    // Match CSS object-cover crop so mosaic colors align 1:1 with the final image
    const imgAspect = seedImg.naturalWidth / Math.max(1, seedImg.naturalHeight);
    const boxAspect = cols / Math.max(1, rows);
    let sx = 0;
    let sy = 0;
    let sw = seedImg.naturalWidth;
    let sh = seedImg.naturalHeight;

    if (imgAspect > boxAspect) {
      sw = seedImg.naturalHeight * boxAspect;
      sx = (seedImg.naturalWidth - sw) / 2;
    } else {
      sh = seedImg.naturalWidth / boxAspect;
      sy = (seedImg.naturalHeight - sh) / 2;
    }

    ctx.drawImage(seedImg, sx, sy, sw, sh, 0, 0, cols, rows);
    const data = ctx.getImageData(0, 0, cols, rows).data;
    const rgb = new Uint8ClampedArray(cols * rows * 3);
    for (let i = 0, p = 0; i < cols * rows; i++, p += 4) {
      rgb[i * 3] = data[p];
      rgb[i * 3 + 1] = data[p + 1];
      rgb[i * 3 + 2] = data[p + 2];
    }
    return rgb;
  } catch {
    return null;
  }
}

function PixelatedImageInner({
  src,
  alt = "",
  sizes,
  loading = "eager",
  fetchPriority,
  decoding = "async",
  useNextImage = true,
  className = "",
  imgClassName = "",
  theme = "dark",
  pixelSize = 20,
  showStatusBadge = false,
  statusLabel = "RESOLVING FRAME",
  onLoad: externalOnLoad,
  onError: externalOnError,
}) {
  const prefersReduced = useReducedMotion();

  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const imgRef = useRef(null);

  const [isLoaded, setIsLoaded] = useState(false);
  const [isErrored, setIsErrored] = useState(false);
  const [revealDone, setRevealDone] = useState(false);
  const [showBadge, setShowBadge] = useState(false);
  const [isInView, setIsInView] = useState(loading !== "lazy");

  // Animation state refs (60/120fps without React re-render churn)
  const isLoadedRef = useRef(false);
  const dissolveStartRef = useRef(null);
  const dissolveDurationRef = useRef(520);
  const animStartRef = useRef(0);
  const seedImgRef = useRef(null);
  const seedColorsRef = useRef(null);
  const seedLoadTimeRef = useRef(0);
  const gridRef = useRef({
    cols: 0,
    rows: 0,
    drawW: 0,
    drawH: 0,
    phases: null,
    speeds: null,
    thresholds: null,
  });

  const triggerLoaded = useCallback(
    (fromMountCache = false) => {
      if (isLoadedRef.current) return;
      isLoadedRef.current = true;
      dissolveDurationRef.current = fromMountCache ? 240 : 520;
      setIsLoaded(true);
      setShowBadge(false);

      if (prefersReduced) {
        setRevealDone(true);
      } else {
        // Wait one animation frame so the underlying crisp <img> paints before dissolving pixels
        requestAnimationFrame(() => {
          dissolveStartRef.current = performance.now();
        });
      }
    },
    [prefersReduced]
  );

  const handleImgLoad = useCallback(
    (e) => {
      triggerLoaded(false);
      externalOnLoad?.(e);
    },
    [triggerLoaded, externalOnLoad]
  );

  const handleImgError = useCallback(
    (e) => {
      setIsErrored(true);
      setShowBadge(false);
      externalOnError?.(e);
    },
    [externalOnError]
  );

  // Detect already-cached image immediately on mount
  useEffect(() => {
    const imgEl = imgRef.current;
    if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
      triggerLoaded(true);
    }
  }, [triggerLoaded]);

  // Delay showing status badge slightly so instant/cached images never flicker it
  useEffect(() => {
    if (!showStatusBadge || isLoaded || isErrored) {
      setShowBadge(false);
      return;
    }
    const timer = setTimeout(() => {
      if (!isLoadedRef.current) {
        setShowBadge(true);
      }
    }, 90);
    return () => clearTimeout(timer);
  }, [showStatusBadge, isLoaded, isErrored]);

  // Lazy-visibility observer so offscreen archive frames spend zero CPU
  useEffect(() => {
    if (loading !== "lazy" || isInView) return;
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setIsInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: "180px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [loading, isInView]);

  // Fetch tiny ~1KB Cloudinary micro-seed so pixels morph into the real photo's palette
  useEffect(() => {
    if (!isInView || revealDone || isLoadedRef.current) return;
    const seedUrl = getMicroSeedUrl(src);
    if (!seedUrl) return;

    let cancelled = false;
    const seedImg = new window.Image();
    if (!seedUrl.startsWith("/")) {
      seedImg.crossOrigin = "anonymous";
    }
    seedImg.decoding = "async";

    seedImg.onload = () => {
      if (cancelled) return;
      seedImgRef.current = seedImg;
      seedLoadTimeRef.current = performance.now();
      const { cols, rows } = gridRef.current;
      if (cols > 0 && rows > 0) {
        seedColorsRef.current = sampleSeedToGrid(seedImg, cols, rows);
      }
    };

    seedImg.onerror = () => {
      // Silently keep procedural latent diffusion palette
    };

    seedImg.src = seedUrl;

    return () => {
      cancelled = true;
      seedImg.onload = null;
      seedImg.onerror = null;
    };
  }, [src, isInView, revealDone]);

  // Build / resize pixel grid geometry & run 60fps AI pixel diffusion + dissolve canvas
  useEffect(() => {
    if (revealDone || !isInView) return;

    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rebuildGrid = () => {
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      const rect = !cw || !ch ? container.getBoundingClientRect() : null;
      const rectW = Math.max(80, cw || rect?.width || 320);
      const rectH = Math.max(60, ch || rect?.height || 220);

      const drawW = Math.max(120, Math.min(720, Math.round(rectW)));
      const drawH = Math.max(80, Math.round(drawW * (rectH / rectW)));

      if (canvas.width !== drawW || canvas.height !== drawH) {
        canvas.width = drawW;
        canvas.height = drawH;
      }

      const targetCssCell = clamp(pixelSize, 10, 28);
      const blockDrawPx = Math.max(8, (targetCssCell / rectW) * drawW);
      const cols = clamp(Math.round(drawW / blockDrawPx), 10, 48);
      const rows = clamp(Math.round(drawH / blockDrawPx), 8, 42);
      const total = cols * rows;

      if (
        gridRef.current.cols !== cols ||
        gridRef.current.rows !== rows ||
        !gridRef.current.phases
      ) {
        const phases = new Float32Array(total);
        const speeds = new Float32Array(total);
        const thresholds = new Float32Array(total);

        for (let r = 0; r < rows; r++) {
          const ny = rows > 1 ? r / (rows - 1) : 0.5;
          for (let c = 0; c < cols; c++) {
            const nx = cols > 1 ? c / (cols - 1) : 0.5;
            const i = r * cols + c;

            phases[i] = hash2D(c * 1.7, r * 2.3) * Math.PI * 2;
            speeds[i] = 0.75 + hash2D(c * 3.1 + 7, r * 1.9 + 3) * 0.85;

            // Organic radial + diagonal + noise threshold for fluid wave crystallization
            const dx = nx - 0.5;
            const dy = ny - 0.5;
            const radial = Math.sqrt(dx * dx + dy * dy) / 0.7071;
            const diagonal = nx * 0.6 + ny * 0.4;
            const organic = valueNoise2D(c * 0.35, r * 0.35);
            const jitter = hash2D(c + 19.3, r + 41.7);

            thresholds[i] = clamp(
              radial * 0.34 + diagonal * 0.24 + organic * 0.26 + jitter * 0.16,
              0,
              1
            );
          }
        }

        gridRef.current = {
          cols,
          rows,
          drawW,
          drawH,
          phases,
          speeds,
          thresholds,
        };

        if (seedImgRef.current) {
          seedColorsRef.current = sampleSeedToGrid(seedImgRef.current, cols, rows);
        }
      } else {
        gridRef.current.drawW = drawW;
        gridRef.current.drawH = drawH;
      }
    };

    rebuildGrid();

    let resizeObserver = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(rebuildGrid);
      resizeObserver.observe(container);
    }

    animStartRef.current = performance.now();
    let rafId = 0;

    const isLight = theme === "light";

    const renderFrame = (now) => {
      const { cols, rows, drawW, drawH, phases, speeds, thresholds } =
        gridRef.current;

      if (!cols || !rows || !phases) {
        if (!prefersReduced) {
          rafId = requestAnimationFrame(renderFrame);
        }
        return;
      }

      const elapsed = (now - animStartRef.current) * 0.001;
      const seedColors = seedColorsRef.current;
      const seedMix =
        seedColors && seedLoadTimeRef.current > 0
          ? 1 -
            Math.pow(
              1 - clamp((now - seedLoadTimeRef.current) / 340, 0, 1),
              3
            )
          : 0;

      const isDissolving =
        isLoadedRef.current && dissolveStartRef.current !== null;
      const dissolveT = isDissolving
        ? clamp(
            (now - dissolveStartRef.current) / dissolveDurationRef.current,
            0,
            1
          )
        : 0;

      ctx.clearRect(0, 0, drawW, drawH);

      const cellW = drawW / cols;
      const cellH = drawH / rows;
      const gap = Math.min(1.1, Math.max(0.45, Math.min(cellW, cellH) * 0.045));

      // Diagonal diffusion scan sweep position (loops smoothly every ~2.6s)
      const sweepPos = ((elapsed * 0.52) % 1.5) - 0.25;

      for (let r = 0; r < rows; r++) {
        const ny = rows > 1 ? r / (rows - 1) : 0.5;
        const y = r * cellH;

        for (let c = 0; c < cols; c++) {
          const nx = cols > 1 ? c / (cols - 1) : 0.5;
          const x = c * cellW;
          const idx = r * cols + c;

          let alpha = 1;
          let scale = 1;
          let lockFlash = 0;

          if (isDissolving) {
            const localT = clamp(
              (dissolveT * 1.48 - thresholds[idx] * 0.64) / 0.54,
              0,
              1
            );
            if (localT >= 1) continue;

            const eased = 1 - Math.pow(1 - localT, 3);
            alpha = 1 - eased;
            scale = 1 - eased * 0.42;

            // Brief bright crystallization pulse right before pixel dissolves
            if (localT > 0.02 && localT < 0.36) {
              lockFlash = Math.sin((localT / 0.36) * Math.PI) * 26;
            }
          }

          const waveA = Math.sin(nx * 4.4 + ny * 3.1 - elapsed * 2.2);
          const waveB = Math.cos(nx * 6.8 - ny * 5.2 + elapsed * 1.6);
          const shimmer = Math.sin(elapsed * speeds[idx] * 3.1 + phases[idx]);
          const scanDist = nx * 0.68 + ny * 0.32 - sweepPos;
          const sweep = Math.exp(-(scanDist * scanDist) * 18);

          let baseR;
          let baseG;
          let baseB;

          if (isLight) {
            const lum =
              224 +
              (waveA * 0.5 + waveB * 0.5) * 6 +
              shimmer * 5.5 +
              sweep * 10;
            baseR = lum + 2;
            baseG = lum + 1;
            baseB = lum - 2;
          } else {
            const lum =
              31 +
              (waveA * 0.5 + waveB * 0.5) * 8 +
              shimmer * 7.5 +
              sweep * 22;
            // Subtle cool/warm iridescent latent hint
            baseR = lum + Math.sin(nx * 3.2 + elapsed * 0.85) * 4 + sweep * 7;
            baseG = lum + Math.sin(ny * 3.0 - elapsed * 0.7) * 4 + sweep * 7;
            baseB =
              lum +
              5 +
              Math.cos((nx + ny) * 2.4 + elapsed * 1.05) * 6 +
              sweep * 12;
          }

          if (seedMix > 0 && seedColors) {
            const si = idx * 3;
            const sMod = shimmer * (isLight ? 6 : 8) + sweep * (isLight ? 8 : 16);
            const sr = seedColors[si] + sMod;
            const sg = seedColors[si + 1] + sMod;
            const sb = seedColors[si + 2] + sMod;

            baseR = lerp(baseR, sr, seedMix);
            baseG = lerp(baseG, sg, seedMix);
            baseB = lerp(baseB, sb, seedMix);
          }

          // Subtle twinkling "active sampling" block highlight
          const spark = shimmer > 0.9 ? (shimmer - 0.9) * 140 : 0;
          const rr = clamp(Math.round(baseR + lockFlash + spark), 0, 255);
          const gg = clamp(Math.round(baseG + lockFlash + spark), 0, 255);
          const bb = clamp(Math.round(baseB + lockFlash + spark), 0, 255);

          ctx.globalAlpha = alpha;
          ctx.fillStyle = `rgb(${rr},${gg},${bb})`;

          const drawSizeW = Math.max(1, (cellW - gap) * scale);
          const drawSizeH = Math.max(1, (cellH - gap) * scale);
          const px = x + (cellW - drawSizeW) * 0.5;
          const py = y + (cellH - drawSizeH) * 0.5;

          ctx.fillRect(px, py, drawSizeW, drawSizeH);
        }
      }

      ctx.globalAlpha = 1;

      if (isDissolving && dissolveT >= 1) {
        ctx.clearRect(0, 0, drawW, drawH);
        setRevealDone(true);
        return;
      }

      if (!prefersReduced) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    if (prefersReduced) {
      renderFrame(performance.now());
    } else {
      rafId = requestAnimationFrame(renderFrame);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
    };
  }, [isInView, revealDone, pixelSize, theme, prefersReduced]);

  const baseBgClass = theme === "light" ? "bg-[#e5e3de]" : "bg-[#18181b]";

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden ${baseBgClass} ${className}`}
    >
      {/* Underlying full-resolution image */}
      {useNextImage ? (
        <Image
          ref={imgRef}
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          loading={loading}
          fetchPriority={fetchPriority}
          decoding={decoding}
          onLoad={handleImgLoad}
          onError={handleImgError}
          className={`${imgClassName} ${isLoaded ? "opacity-100" : "opacity-0"}`}
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          loading={loading}
          decoding={decoding}
          onLoad={handleImgLoad}
          onError={handleImgError}
          className={`${imgClassName} ${isLoaded ? "opacity-100" : "opacity-0"}`}
        />
      )}

      {/* Pixelated AI-generation & fluid dissolve canvas */}
      {!revealDone && !isErrored ? (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 w-full h-full block"
        />
      ) : null}

      {/* Minimal unobtrusive status indicator while fetching from Cloudinary */}
      {showStatusBadge && showBadge && !isLoaded && !isErrored ? (
        <div
          aria-live="polite"
          className="pointer-events-none absolute left-3.5 bottom-3.5 z-20 flex items-center gap-2 rounded-full bg-[#111113]/68 backdrop-blur-md border border-[#f1f0ed]/18 px-3 py-1.5 shadow-[0_6px_20px_rgba(0,0,0,0.28)]"
        >
          <span
            aria-hidden="true"
            className="grid grid-cols-2 gap-[2px] w-2.5 h-2.5"
          >
            <span className="bg-[#f1f0ed] rounded-[1px] animate-pulse" />
            <span
              className="bg-[#f1f0ed]/60 rounded-[1px] animate-pulse"
              style={{ animationDelay: "150ms" }}
            />
            <span
              className="bg-[#f1f0ed]/60 rounded-[1px] animate-pulse"
              style={{ animationDelay: "300ms" }}
            />
            <span
              className="bg-[#f1f0ed] rounded-[1px] animate-pulse"
              style={{ animationDelay: "450ms" }}
            />
          </span>
          <span className="font-mono text-[10px] tracking-[0.16em] uppercase text-[#f1f0ed]/90">
            {statusLabel}
          </span>
        </div>
      ) : null}

      {/* Graceful fallback if image fails to load */}
      {isErrored ? (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#18181b]/90 px-4 text-center">
          <span className="mono-label text-[#f1f0ed]/70">
            UNABLE TO LOAD FRAME
          </span>
        </div>
      ) : null}
    </div>
  );
}

export default function PixelatedImage(props) {
  return <PixelatedImageInner key={props.src} {...props} />;
}
