"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useAnimationFrame, useReducedMotion } from "motion/react";
import { GlowingButton } from "@/components/ui/glowing-effect";
import { useLenis } from "./LenisProvider";

function wrapSignedDistance(index, position, total) {
  if (total <= 0) return 0;
  let d = (((index - position) % total) + total) % total;
  if (d > total / 2) d -= total;
  return d;
}

export default function CircularRing3D({
  photos = [],
  onSelectPhoto,
  focusTrigger = 0,
}) {
  const stageRef = useRef(null);
  const cardRefs = useRef([]);
  const blurVeilRef = useRef(null);
  const prefersReduced = useReducedMotion();
  const lenis = useLenis();

  // Continuous index position around the circular wheel (1.0 = 1 card slot)
  const positionRef = useRef(0);
  const targetPositionRef = useRef(0);
  const velocityRef = useRef(0);
  const isDraggingRef = useRef(false);
  const lastPointerXRef = useRef(0);
  const lastMoveTimeRef = useRef(0);
  const dragDistanceRef = useRef(0);
  const lastScrollYRef = useRef(0);

  // Subtle cursor parallax
  const pointerOffsetRef = useRef({ x: 0, y: 0, tx: 0, ty: 0 });

  const [isGrabbing, setIsGrabbing] = useState(false);
  const [stageWidth, setStageWidth] = useState(1150);
  const [activeIndex, setActiveIndex] = useState(0);
  const activeIndexRef = useRef(0);

  const ringPhotos = photos;
  const count = ringPhotos.length;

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

  // Sweep cleanly to index 0 when a new visitor capture is added
  useEffect(() => {
    if (focusTrigger === 0 || count === 0) return;
    const current = targetPositionRef.current;
    const nearestCycle = Math.round(current / count) * count;
    targetPositionRef.current = nearestCycle;
    velocityRef.current = 0;
  }, [focusTrigger, count]);

  // Couple Lenis smooth scroll to circular wheel rotation
  useEffect(() => {
    if (prefersReduced) return;

    if (lenis) {
      lastScrollYRef.current = lenis.scroll || 0;
      const onLenisScroll = ({ scroll }) => {
        const delta = scroll - lastScrollYRef.current;
        lastScrollYRef.current = scroll;
        targetPositionRef.current += delta * 0.0042;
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
      targetPositionRef.current += delta * 0.0042;
    };
    window.addEventListener("scroll", onWindowScroll, { passive: true });
    return () => window.removeEventListener("scroll", onWindowScroll);
  }, [lenis, prefersReduced]);

  // Global pointer drag tracking with throw momentum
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
      // Dragging right pulls left cards forward (natural grab feel)
      const slotDelta = -dx * 0.009;
      targetPositionRef.current += slotDelta;
      positionRef.current += slotDelta * 0.7;

      const instVelocity = (slotDelta / dt) * 16.667;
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
    const horizontalDelta =
      Math.abs(e.deltaX) > Math.abs(e.deltaY)
        ? e.deltaX
        : e.shiftKey
          ? e.deltaY
          : 0;
    if (horizontalDelta !== 0) {
      targetPositionRef.current += horizontalDelta * 0.0045;
    }
  };

  const nudgeRing = useCallback((step) => {
    targetPositionRef.current += step;
  }, []);

  // 60fps 3D circular projection with fixed angular spacing so cards never clutter
  useAnimationFrame((_, delta) => {
    if (count === 0) return;

    const dt = Math.min(delta, 48) / 16.667;

    if (!isDraggingRef.current) {
      targetPositionRef.current += velocityRef.current * dt;
      velocityRef.current *= Math.pow(0.92, dt);
      if (Math.abs(velocityRef.current) < 0.0001) {
        velocityRef.current = 0;
      }

      if (!prefersReduced && velocityRef.current === 0) {
        targetPositionRef.current += 0.0012 * dt;
      }
    }

    const follow = prefersReduced ? 0.35 : 1 - Math.pow(0.84, dt);
    positionRef.current += (targetPositionRef.current - positionRef.current) * follow;

    // Update centered index indicator only when it actually changes
    const frontIdx = ((Math.round(positionRef.current) % count) + count) % count;
    if (frontIdx !== activeIndexRef.current) {
      activeIndexRef.current = frontIdx;
      setActiveIndex(frontIdx);
    }

    // Smooth cursor parallax
    const p = pointerOffsetRef.current;
    p.x += (p.tx - p.x) * 0.08 * dt;
    p.y += (p.ty - p.y) * 0.08 * dt;

    const isMobile = stageWidth < 640;
    const isTablet = stageWidth >= 640 && stageWidth < 1024;
    // Calibrated circular slot counts per breakpoint so larger cards always have clean breathing room
    const ringSlots = isMobile ? 5 : isTablet ? 6 : 7;
    const effectiveSlots = Math.min(count, ringSlots);
    const slotAngle = (Math.PI * 2) / Math.max(1, effectiveSlots);
    const maxVisibleSlots = effectiveSlots / 2;

    const radiusX = isMobile
      ? Math.max(168, stageWidth * 0.46)
      : isTablet
        ? Math.max(275, stageWidth * 0.42)
        : Math.min(545, stageWidth * 0.41);
    const radiusZ = isMobile ? 160 : isTablet ? 220 : Math.min(310, stageWidth * 0.25);
    const arcLiftY = isMobile ? 18 : isTablet ? 26 : 36;

    // Position the back blur veil right between foreground cards and receding back cards
    if (blurVeilRef.current) {
      const veilZ = -radiusZ * 1.18;
      blurVeilRef.current.style.transform = `translate3d(0px, -14px, ${veilZ.toFixed(1)}px)`;
    }

    for (let i = 0; i < count; i++) {
      const el = cardRefs.current[i];
      if (!el) continue;

      const d = wrapSignedDistance(i, positionRef.current, count);
      const absD = Math.abs(d);

      // Cards beyond the back half of the circular drum stay tucked invisibly behind the back blur
      if (count > ringSlots && absD > maxVisibleSlots + 0.15) {
        el.style.opacity = "0";
        el.style.pointerEvents = "none";
        el.style.zIndex = "1";
        el.style.transform = `translate3d(0px, -30px, ${(-radiusZ * 2).toFixed(1)}px) scale(0.55)`;
        continue;
      }

      const theta = d * slotAngle;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      // 0 (back) -> 1 (front center)
      const depthFactor = (cosT + 1) / 2;

      const x =
        sinT * radiusX +
        (prefersReduced ? 0 : p.x * (10 + depthFactor * 26));
      const z = (cosT - 1) * radiusZ;
      const y =
        -cosT * arcLiftY +
        Math.sin(theta * 2) * 4 +
        (prefersReduced ? 0 : p.y * (6 + depthFactor * 16));

      const rotateY = sinT * (isMobile ? 42 : 34);
      const rotateX = -cosT * 3.5;
      const scale = (isMobile ? 0.64 : 0.65) + depthFactor * 0.4;

      // Softly fade cards as they pass behind the back blur plane
      let opacity = 0.22 + Math.pow(depthFactor, 1.35) * 0.78;
      if (count > ringSlots && absD > maxVisibleSlots - 0.65) {
        const edgeFade = Math.max(
          0,
          1 - (absD - (maxVisibleSlots - 0.65)) / 0.8
        );
        opacity *= edgeFade;
      }

      // Blur veil sits at zIndex 95 (around depthFactor ~ 0.42); back cards drop behind it
      const zIndex = Math.round(depthFactor * 200) + 10;
      const isBehindVeil = depthFactor < 0.42;
      const cardBlur = isBehindVeil
        ? Math.min(7, (0.42 - depthFactor) * 18)
        : 0;

      el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, ${z.toFixed(2)}px) rotateY(${rotateY.toFixed(2)}deg) rotateX(${rotateX.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      el.style.opacity = opacity.toFixed(3);
      el.style.zIndex = String(zIndex);
      el.style.filter = cardBlur > 0.2 ? `blur(${cardBlur.toFixed(1)}px)` : "none";
      el.style.pointerEvents = opacity > 0.28 && !isBehindVeil ? "auto" : "none";
    }
  });

  return (
    <div className="relative z-10 isolate w-full flex flex-col items-center">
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
        className={`relative w-full h-[290px] sm:h-[370px] md:h-[430px] lg:h-[480px] xl:h-[510px] overflow-x-clip select-none touch-pan-y ${
          isGrabbing ? "cursor-grabbing" : "cursor-grab"
        }`}
        style={{
          perspective: "1450px",
          perspectiveOrigin: "50% 48%",
        }}
      >
        <div
          className="relative w-full h-full"
          style={{ transformStyle: "preserve-3d" }}
        >
          {/* Back Blur Veil — sits behind foreground cards so receding/queued cards diffuse cleanly */}
          <div
            ref={blurVeilRef}
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[96%] max-w-[1120px] h-[220px] sm:h-[280px] lg:h-[350px] rounded-full bg-[#f1f0ed]/60 backdrop-blur-md"
            style={{
              zIndex: 95,
              WebkitMaskImage:
                "radial-gradient(ellipse 68% 64% at 50% 50%, rgba(0,0,0,1) 36%, rgba(0,0,0,0.68) 68%, transparent 100%)",
              maskImage:
                "radial-gradient(ellipse 68% 64% at 50% 50%, rgba(0,0,0,1) 36%, rgba(0,0,0,0.68) 68%, transparent 100%)",
            }}
          />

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
              className="group absolute left-1/2 top-1/2 -ml-[82px] -mt-[54px] sm:-ml-[114px] sm:-mt-[72px] md:-ml-[138px] md:-mt-[87px] lg:-ml-[160px] lg:-mt-[101px] xl:-ml-[178px] xl:-mt-[112px] w-[164px] h-[108px] sm:w-[228px] sm:h-[144px] md:w-[276px] md:h-[174px] lg:w-[320px] lg:h-[202px] xl:w-[356px] xl:h-[224px] focus:outline-none"
              style={{
                transformStyle: "preserve-3d",
                willChange: "transform, opacity, filter",
                cursor: "inherit",
              }}
            >
              <div className="relative w-full h-full rounded-[6px] overflow-hidden bg-[#e6e4df] shadow-[0_10px_30px_rgba(0,0,0,0.12),0_2px_6px_rgba(0,0,0,0.06)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.05] group-hover:-translate-y-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.url}
                  alt={photo.caption || `Captured by ${photo.author}`}
                  draggable={false}
                  loading={index < 6 ? "eager" : "lazy"}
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
        className="mt-2 flex items-center justify-center gap-4"
      >
        <GlowingButton
          onClick={() => nudgeRing(-1)}
          aria-label="Rotate ring left"
          buttonClassName="px-3 py-1.5"
        >
          ←
        </GlowingButton>
        <span className="mono-label text-[#6b6b6b]">
          DRAG OR SCROLL · {String(activeIndex + 1).padStart(2, "0")}/
          {String(Math.max(1, count)).padStart(2, "0")}
        </span>
        <GlowingButton
          onClick={() => nudgeRing(1)}
          aria-label="Rotate ring right"
          buttonClassName="px-3 py-1.5"
        >
          →
        </GlowingButton>
      </motion.div>
    </div>
  );
}
