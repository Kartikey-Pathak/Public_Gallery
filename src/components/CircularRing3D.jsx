"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useAnimationFrame, useReducedMotion } from "motion/react";
import { useLenis } from "./LenisProvider";

export default function CircularRing3D({
  photos = [],
  onSelectPhoto,
  focusTrigger = 0,
}) {
  const stageRef = useRef(null);
  const cardRefs = useRef([]);
  const prefersReduced = useReducedMotion();
  const lenis = useLenis();

  // Ring physics refs (mutated at 60fps with zero React re-renders)
  const angleRef = useRef(0);
  const targetAngleRef = useRef(0);
  const velocityRef = useRef(0);
  const isDraggingRef = useRef(false);
  const lastPointerXRef = useRef(0);
  const lastMoveTimeRef = useRef(0);
  const dragDistanceRef = useRef(0);
  const lastScrollYRef = useRef(0);

  // Subtle cursor parallax
  const pointerOffsetRef = useRef({ x: 0, y: 0, tx: 0, ty: 0 });

  const [isGrabbing, setIsGrabbing] = useState(false);
  const [stageWidth, setStageWidth] = useState(1100);

  const ringPhotos = photos.slice(0, 12);
  const count = ringPhotos.length;

  // Measure stage for responsive 3D radius
  useEffect(() => {
    const updateSize = () => {
      if (stageRef.current) {
        setStageWidth(stageRef.current.clientWidth || window.innerWidth);
      }
    };
    updateSize();
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, []);

  // Rotate cleanly to front card (index 0) when a new photo is captured
  useEffect(() => {
    if (focusTrigger === 0) return;
    const current = targetAngleRef.current;
    const twoPi = Math.PI * 2;
    const nearestFullTurn = Math.round(current / twoPi) * twoPi;
    targetAngleRef.current = nearestFullTurn;
    velocityRef.current = 0;
  }, [focusTrigger]);

  // Couple Lenis smooth scroll to 3D circular rotation
  useEffect(() => {
    if (prefersReduced) return;

    if (lenis) {
      lastScrollYRef.current = lenis.scroll || 0;
      const onLenisScroll = ({ scroll }) => {
        const delta = scroll - lastScrollYRef.current;
        lastScrollYRef.current = scroll;
        targetAngleRef.current += delta * 0.0022;
      };
      lenis.on("scroll", onLenisScroll);
      return () => {
        lenis.off("scroll", onLenisScroll);
      };
    }

    lastScrollYRef.current = window.scrollY || 0;
    const onWindowScroll = () => {
      const y = window.scrollY || 0;
      const delta = y - lastScrollYRef.current;
      lastScrollYRef.current = y;
      targetAngleRef.current += delta * 0.0022;
    };
    window.addEventListener("scroll", onWindowScroll, { passive: true });
    return () => window.removeEventListener("scroll", onWindowScroll);
  }, [lenis, prefersReduced]);

  // Global drag tracking so pointer release outside stage always cleans up
  useEffect(() => {
    const handlePointerMove = (e) => {
      if (stageRef.current) {
        const rect = stageRef.current.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
        const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
        pointerOffsetRef.current.tx = Math.max(-0.5, Math.min(0.5, nx));
        pointerOffsetRef.current.ty = Math.max(-0.5, Math.min(0.5, ny));
      }

      if (!isDraggingRef.current) return;

      const dx = e.clientX - lastPointerXRef.current;
      const now = performance.now();
      const dt = Math.max(8, now - lastMoveTimeRef.current);

      dragDistanceRef.current += Math.abs(dx);
      const angleDelta = dx * 0.0052;
      targetAngleRef.current += angleDelta;
      angleRef.current += angleDelta * 0.65;

      // Angular velocity per ~16ms frame
      const instVelocity = (angleDelta / dt) * 16.667;
      velocityRef.current = velocityRef.current * 0.45 + instVelocity * 0.55;

      lastPointerXRef.current = e.clientX;
      lastMoveTimeRef.current = now;
    };

    const handlePointerUp = () => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      setIsGrabbing(false);
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };
  }, []);

  const handlePointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    isDraggingRef.current = true;
    setIsGrabbing(true);
    lastPointerXRef.current = e.clientX;
    lastMoveTimeRef.current = performance.now();
    dragDistanceRef.current = 0;
    velocityRef.current = 0;
  };

  const handleWheel = (e) => {
    // Allow horizontal trackpad swipes or shift+wheel to spin the ring directly
    const horizontalDelta =
      Math.abs(e.deltaX) > Math.abs(e.deltaY)
        ? e.deltaX
        : e.shiftKey
          ? e.deltaY
          : 0;
    if (horizontalDelta !== 0) {
      targetAngleRef.current -= horizontalDelta * 0.0025;
    }
  };

  const nudgeRing = useCallback(
    (direction) => {
      const step = count > 0 ? (Math.PI * 2) / count : Math.PI / 4;
      targetAngleRef.current += direction * step;
    },
    [count]
  );

  // 60fps 3D circle layout & depth projection
  useAnimationFrame((_, delta) => {
    if (count === 0) return;

    const dt = Math.min(delta, 48) / 16.667;

    if (!isDraggingRef.current) {
      targetAngleRef.current += velocityRef.current * dt;
      velocityRef.current *= Math.pow(0.92, dt);
      if (Math.abs(velocityRef.current) < 0.00005) {
        velocityRef.current = 0;
      }

      if (!prefersReduced && velocityRef.current === 0) {
        targetAngleRef.current += 0.00045 * dt;
      }
    }

    const follow = prefersReduced ? 0.35 : 1 - Math.pow(0.84, dt);
    angleRef.current += (targetAngleRef.current - angleRef.current) * follow;

    // Smooth cursor parallax
    const p = pointerOffsetRef.current;
    p.x += (p.tx - p.x) * 0.08 * dt;
    p.y += (p.ty - p.y) * 0.08 * dt;

    const isMobile = stageWidth < 640;
    const radiusX = isMobile
      ? Math.max(135, stageWidth * 0.38)
      : Math.min(440, stageWidth * 0.36);
    const radiusZ = isMobile ? 130 : Math.min(250, stageWidth * 0.22);
    const arcLiftY = isMobile ? 18 : 30;

    for (let i = 0; i < count; i++) {
      const el = cardRefs.current[i];
      if (!el) continue;

      const theta = angleRef.current + (i / count) * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      const depthFactor = (cosT + 1) / 2; // 0 (back) -> 1 (front)
      const x = sinT * radiusX + (prefersReduced ? 0 : p.x * (12 + depthFactor * 26));
      const z = (cosT - 1) * radiusZ;
      const y =
        -cosT * arcLiftY +
        Math.sin(theta * 2) * 5 +
        (prefersReduced ? 0 : p.y * (8 + depthFactor * 16));

      const rotateY = sinT * 34;
      const rotateX = -cosT * 3.5;
      const scale = (isMobile ? 0.68 : 0.66) + depthFactor * 0.38;
      const opacity = 0.34 + depthFactor * 0.66;
      const zIndex = Math.round(depthFactor * 200) + 10;

      el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, ${z.toFixed(2)}px) rotateY(${rotateY.toFixed(2)}deg) rotateX(${rotateX.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      el.style.opacity = opacity.toFixed(3);
      el.style.zIndex = String(zIndex);
    }
  });

  return (
    <div className="w-full flex flex-col items-center">
      {/* 3D Perspective Stage */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onWheel={handleWheel}
        onPointerLeave={() => {
          pointerOffsetRef.current.tx = 0;
          pointerOffsetRef.current.ty = 0;
        }}
        role="region"
        aria-label="3D circular photo gallery. Drag left or right to rotate."
        className={`relative w-full h-[320px] sm:h-[400px] md:h-[450px] select-none touch-pan-y ${
          isGrabbing ? "cursor-grabbing" : "cursor-grab"
        }`}
        style={{
          perspective: "1350px",
          perspectiveOrigin: "50% 48%",
        }}
      >
        <div
          className="relative w-full h-full"
          style={{ transformStyle: "preserve-3d" }}
        >
          {ringPhotos.map((photo, index) => (
            <button
              key={photo.id}
              type="button"
              ref={(el) => {
                cardRefs.current[index] = el;
              }}
              onClick={() => {
                if (dragDistanceRef.current > 6) return;
                onSelectPhoto?.(photo);
              }}
              aria-label={
                photo.caption
                  ? `${photo.caption} by ${photo.author}`
                  : `View frame by ${photo.author}`
              }
              className="group absolute left-1/2 top-1/2 -ml-[78px] -mt-[50px] sm:-ml-[108px] sm:-mt-[68px] md:-ml-[124px] md:-mt-[78px] w-[156px] h-[100px] sm:w-[216px] sm:h-[136px] md:w-[248px] md:h-[156px] focus:outline-none"
              style={{
                transformStyle: "preserve-3d",
                willChange: "transform, opacity",
                cursor: "inherit",
              }}
            >
              <div className="relative w-full h-full rounded-[6px] overflow-hidden bg-[#e6e4df] shadow-[0_10px_30px_rgba(0,0,0,0.12),0_2px_6px_rgba(0,0,0,0.06)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.05] group-hover:-translate-y-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.url}
                  alt={photo.caption || `Captured by ${photo.author}`}
                  draggable={false}
                  loading={index < 4 ? "eager" : "lazy"}
                  className="w-full h-full object-cover pointer-events-none select-none"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 px-2.5 py-2 bg-gradient-to-t from-[#111113]/55 via-[#111113]/15 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end justify-between">
                  <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#f1f0ed] truncate max-w-[80%]">
                    {photo.author || "Anonymous"}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Subtle Ring Controls */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="mt-2 flex items-center justify-center gap-6"
      >
        <button
          type="button"
          onClick={() => nudgeRing(1)}
          aria-label="Rotate ring left"
          className="mono-label text-[#6b6b6b] hover:text-[#111113] transition-colors px-2 py-1 cursor-pointer"
        >
          ←
        </button>
        <span className="mono-label text-[#6b6b6b]">
          DRAG OR SCROLL THE RING
        </span>
        <button
          type="button"
          onClick={() => nudgeRing(-1)}
          aria-label="Rotate ring right"
          className="mono-label text-[#6b6b6b] hover:text-[#111113] transition-colors px-2 py-1 cursor-pointer"
        >
          →
        </button>
      </motion.div>
    </div>
  );
}
