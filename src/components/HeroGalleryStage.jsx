"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { motion, useAnimationFrame, useReducedMotion } from "motion/react";
import { Vaso } from "vaso";
import { NoiseBackground } from "@/components/ui/noise-background";
import { useLenis } from "./LenisProvider";
import ParticleText from "./ParticleText";
import WarpText from "./WarpText";

// Deterministic pseudo-random helper so card scatter stays hydration-safe & balanced
function seededValue(index, salt) {
  const x = Math.sin((index + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

// Generate balanced radial scatter slots around the center title
function createFieldSlots(total) {
  const slots = [];
  for (let i = 0; i < total; i++) {
    // Golden-angle spiral scatter keeps cards naturally dispersed without clumping
    const angle = i * 2.39996323 + seededValue(i, 1) * 0.45;
    const radial = 0.28 + seededValue(i, 2) * 0.68; // keeps immediate dead-center slightly airy
    const aspect = i % 3 === 0 ? "portrait" : "landscape";

    slots.push({
      nx: Math.cos(angle) * radial, // -0.96 .. +0.96 of half-stage width
      ny: Math.sin(angle) * radial, // -0.96 .. +0.96 of half-stage height
      baseZ: (i / total + seededValue(i, 3) * 0.04) % 1,
      tilt: (seededValue(i, 4) - 0.5) * 6,
      aspect,
    });
  }
  return slots;
}

const BATCH_SIZE = 5;

export default function HeroGalleryStage({
  photos = [],
  onSelectPhoto,
  focusTrigger = 0,
  isPaused = false,
}) {
  const heroRef = useRef(null);
  const stageRef = useRef(null);
  const cardRefs = useRef([]);
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const isHeroVisibleRef = useRef(true);
  const [isHeroVisible, setIsHeroVisible] = useState(true);
  const lenis = useLenis();
  const prefersReduced = useReducedMotion();

  // "intro-stack" -> "field" -> "stacking" -> "infinity"
  const [mode, setMode] = useState("intro-stack");
  const [titleRevealed, setTitleRevealed] = useState(false);
  const modeRef = useRef("intro-stack");
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const hoveredIndexRef = useRef(null);
  const introStartRef = useRef(0);
  const unscrambleStartRef = useRef(0);
  const hasUnscrambledRef = useRef(false);

  // Progressive 5-at-a-time image loading queue
  const [unlockedCount, setUnlockedCount] = useState(BATCH_SIZE);
  const unlockedCountRef = useRef(BATCH_SIZE);
  const settledSetRef = useRef(new Set());
  const cardLoadedRef = useRef([]);

  const [stageSize, setStageSize] = useState({ width: 1280, height: 760 });
  const stageSizeRef = useRef({ width: 1280, height: 760 });

  // Continuous animation state (mutated at 60fps via refs)
  const zTravelRef = useRef(0);
  const zVelocityRef = useRef(0);
  const lastScrollYRef = useRef(0);
  const infinityPhaseRef = useRef(0);
  const phaseVelocityRef = useRef(0);
  const pointerRef = useRef({ x: 0, y: 0, tx: 0, ty: 0 });
  const cardStateRef = useRef([]);

  // Dragging & throw inertia state
  const isDraggingRef = useRef(false);
  const lastPointerXRef = useRef(0);
  const lastMoveTimeRef = useRef(0);
  const dragDistanceRef = useRef(0);

  // Render unique photos only (up to 20) so no duplicate frames appear
  const stageCards = useMemo(() => {
    const seen = new Set();
    const unique = [];
    for (const photo of photos) {
      if (!photo?.url || seen.has(photo.id)) continue;
      seen.add(photo.id);
      unique.push({ photo, key: photo.id });
      if (unique.length >= 20) break;
    }
    return unique;
  }, [photos]);

  const slots = useMemo(
    () => createFieldSlots(stageCards.length),
    [stageCards.length]
  );

  useEffect(() => {
    modeRef.current = mode;
    if (mode !== "intro-stack") {
      setTitleRevealed(true);
    }
  }, [mode]);

  useEffect(() => {
    unlockedCountRef.current = unlockedCount;
  }, [unlockedCount]);

  // Safety timer so each batch of 5 advances even if an image is slow
  useEffect(() => {
    if (unlockedCount >= stageCards.length) return;
    const timer = setTimeout(() => {
      setUnlockedCount((prev) =>
        Math.min(stageCards.length, prev + BATCH_SIZE)
      );
    }, 1100);
    return () => clearTimeout(timer);
  }, [unlockedCount, stageCards.length]);

  // Initial load choreography: wait briefly for first batch of 5 to decode, then unscramble
  useEffect(() => {
    introStartRef.current = performance.now();
    if (prefersReduced) {
      hasUnscrambledRef.current = true;
      setMode("field");
      return;
    }

    const triggerUnscramble = () => {
      if (hasUnscrambledRef.current) return;
      hasUnscrambledRef.current = true;
      unscrambleStartRef.current = performance.now();
      setMode((curr) => (curr === "intro-stack" ? "field" : curr));
    };

    const maxTimer = setTimeout(triggerUnscramble, 950);
    return () => clearTimeout(maxTimer);
  }, [prefersReduced]);

  const handleCardImageSettled = (index, didLoad = true) => {
    if (didLoad) {
      cardLoadedRef.current[index] = true;
    }
    settledSetRef.current.add(index);

    const settledCount = settledSetRef.current.size;

    // Advance to the next batch of 5 once the current batch settles
    if (
      settledCount >= Math.min(unlockedCountRef.current, stageCards.length) &&
      unlockedCountRef.current < stageCards.length
    ) {
      setUnlockedCount((prev) =>
        Math.min(stageCards.length, prev + BATCH_SIZE)
      );
    }

    // Start intro unscramble once the initial 5 cards are ready
    const minReady = Math.min(BATCH_SIZE, stageCards.length);
    if (
      !hasUnscrambledRef.current &&
      settledCount >= minReady &&
      modeRef.current === "intro-stack"
    ) {
      const elapsed = performance.now() - introStartRef.current;
      const waitMore = Math.max(200, 560 - elapsed);
      setTimeout(() => {
        if (!hasUnscrambledRef.current && modeRef.current === "intro-stack") {
          hasUnscrambledRef.current = true;
          unscrambleStartRef.current = performance.now();
          setMode("field");
        }
      }, waitMore);
    }
  };

  useEffect(() => {
    hoveredIndexRef.current = hoveredIndex;
  }, [hoveredIndex]);

  useEffect(() => {
    if (isPaused) {
      hoveredIndexRef.current = null;
      setHoveredIndex(null);
      isDraggingRef.current = false;
    }
  }, [isPaused]);

  useEffect(() => {
    const el = heroRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        const visible = entry.isIntersecting;
        isHeroVisibleRef.current = visible;
        setIsHeroVisible(visible);
      },
      { threshold: 0 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const updateSize = () => {
      if (stageRef.current) {
        const next = {
          width: stageRef.current.clientWidth || window.innerWidth,
          height: stageRef.current.clientHeight || window.innerHeight,
        };
        stageSizeRef.current = next;
        setStageSize(next);
      }
    };
    updateSize();
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, []);

  // Briefly return to field/front focus if a new capture is saved
  useEffect(() => {
    if (focusTrigger === 0) return;
    zTravelRef.current += 0.22;
  }, [focusTrigger]);

  // Non-passive wheel & touch interception in Field View so scrolling loops infinitely until ENTER is clicked
  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;

    let touchLastY = 0;
    let touchLastX = 0;
    let touchStartX = 0;
    let touchStartY = 0;
    let lockedHorizontal = false;

    const onWheelNative = (e) => {
      if (modeRef.current === "field" || modeRef.current === "intro-stack") {
        e.preventDefault();
        e.stopPropagation();
        if (prefersReduced) return;

        const dominant =
          Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
        const step = dominant * 0.00042;
        zTravelRef.current += step;
        zVelocityRef.current = zVelocityRef.current * 0.55 + step * 0.45;
      }
    };

    const onTouchStartNative = (e) => {
      if (e.touches.length > 0) {
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
        touchLastX = touchStartX;
        touchLastY = touchStartY;
        lockedHorizontal = false;
      }
    };

    const onTouchMoveNative = (e) => {
      if (e.touches.length === 0) return;
      const cx = e.touches[0].clientX;
      const cy = e.touches[0].clientY;

      if (modeRef.current === "field" || modeRef.current === "intro-stack") {
        e.preventDefault();
        e.stopPropagation();
        if (prefersReduced) return;

        const dy = touchLastY - cy;
        const dx = cx - touchLastX;
        touchLastX = cx;
        touchLastY = cy;

        const step = (dy + dx * 0.6) * 0.0014;
        zTravelRef.current += step;
        zVelocityRef.current = zVelocityRef.current * 0.5 + step * 0.5;
      } else if (modeRef.current === "infinity") {
        // Prevent browser scroll-cancel on dominant horizontal card swipes while allowing vertical scroll
        const totalDx = Math.abs(cx - touchStartX);
        const totalDy = Math.abs(cy - touchStartY);
        if (!lockedHorizontal && totalDx > 6 && totalDx > totalDy * 1.1) {
          lockedHorizontal = true;
        }
        if (lockedHorizontal) {
          e.preventDefault();
        }
      }
    };

    stageEl.addEventListener("wheel", onWheelNative, { passive: false });
    stageEl.addEventListener("touchstart", onTouchStartNative, {
      passive: true,
    });
    stageEl.addEventListener("touchmove", onTouchMoveNative, {
      passive: false,
    });

    return () => {
      stageEl.removeEventListener("wheel", onWheelNative);
      stageEl.removeEventListener("touchstart", onTouchStartNative);
      stageEl.removeEventListener("touchmove", onTouchMoveNative);
    };
  }, [prefersReduced]);

  // Lenis scroll listener: gently advances infinity flow as user scrolls down after pressing ENTER
  useEffect(() => {
    if (prefersReduced) return;

    const handleScrollUpdate = (scrollY) => {
      const delta = scrollY - lastScrollYRef.current;
      lastScrollYRef.current = scrollY;

      if (modeRef.current === "infinity") {
        infinityPhaseRef.current += delta * 0.0018;
      }
    };

    if (lenis) {
      lastScrollYRef.current = lenis.scroll || 0;
      const onLenis = ({ scroll }) => handleScrollUpdate(scroll);
      lenis.on("scroll", onLenis);
      return () => lenis.off("scroll", onLenis);
    }

    lastScrollYRef.current = window.scrollY || 0;
    const onWin = () => handleScrollUpdate(window.scrollY || 0);
    window.addEventListener("scroll", onWin, { passive: true });
    return () => window.removeEventListener("scroll", onWin);
  }, [lenis, prefersReduced]);

  // Cursor parallax + pointer drag scrubbing with throw inertia
  useEffect(() => {
    const onPointerMove = (e) => {
      const { width, height } = stageSizeRef.current;
      pointerRef.current.tx = Math.max(-0.5, Math.min(0.5, e.clientX / Math.max(1, width) - 0.5));
      pointerRef.current.ty = Math.max(-0.5, Math.min(0.5, e.clientY / Math.max(1, height) - 0.5));

      if (!isDraggingRef.current) return;

      const dx = e.clientX - lastPointerXRef.current;
      const now = performance.now();
      const dt = Math.max(8, now - lastMoveTimeRef.current);

      dragDistanceRef.current += Math.abs(dx);

      if (modeRef.current === "field") {
        const zDelta = dx * 0.0014;
        zTravelRef.current += zDelta;
        const instV = (zDelta / dt) * 16.667;
        zVelocityRef.current = zVelocityRef.current * 0.45 + instV * 0.55;
      } else if (modeRef.current === "infinity") {
        const isMob = width < 640;
        const phaseDelta = dx * (isMob ? 0.0038 : 0.0045);
        infinityPhaseRef.current += phaseDelta;
        const instV = (phaseDelta / dt) * 16.667;
        phaseVelocityRef.current = phaseVelocityRef.current * 0.45 + instV * 0.55;
      }

      lastPointerXRef.current = e.clientX;
      lastMoveTimeRef.current = now;
    };

    const onPointerUp = () => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      if (stageRef.current) {
        stageRef.current.style.cursor = "grab";
      }
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, []);

  const handlePointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    isDraggingRef.current = true;
    if (e.pointerType === "mouse" && stageRef.current) {
      stageRef.current.style.cursor = "grabbing";
    }
    lastPointerXRef.current = e.clientX;
    lastMoveTimeRef.current = performance.now();
    dragDistanceRef.current = 0;
    phaseVelocityRef.current = 0;
  };

  const handleWheel = (e) => {
    const horizontalDelta =
      Math.abs(e.deltaX) > Math.abs(e.deltaY)
        ? e.deltaX
        : e.shiftKey
          ? e.deltaY
          : 0;
    if (horizontalDelta === 0) return;

    if (modeRef.current === "field") {
      zTravelRef.current -= horizontalDelta * 0.0008;
    } else if (modeRef.current === "infinity") {
      infinityPhaseRef.current -= horizontalDelta * 0.0025;
    }
  };

  // Handle ENTER button: anchor smoothly, stack all cards into center deck, then unfurl into ∞ loop
  const handleEnterClick = () => {
    if (mode !== "field" && mode !== "intro-stack") {
      if (lenis && (lenis.scroll || 0) > 10) {
        lenis.scrollTo(0, { duration: 0.65 });
      } else if (typeof window !== "undefined" && window.scrollY > 10) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      unscrambleStartRef.current = performance.now();
      setMode("field");
      return;
    }
    if (lenis && (lenis.scroll || 0) > 10) {
      lenis.scrollTo(0, { duration: 0.6 });
    } else if (typeof window !== "undefined" && window.scrollY > 10) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    setMode("stacking");
    setTimeout(() => {
      setMode((curr) => (curr === "stacking" ? "infinity" : curr));
    }, 460);
  };

  // 60fps unified choreography loop: field -> stacking -> infinity / mobile curved flow
  useAnimationFrame((_, delta) => {
    if (isPausedRef.current || !isHeroVisibleRef.current) return;
    const count = stageCards.length;
    if (count === 0) return;

    const dt = Math.min(delta, 48) / 16.667;
    const currentMode = modeRef.current;
    const { width, height } = stageSizeRef.current;
    const isMobile = width < 640;

    // Update travel & phase physics
    if (currentMode === "field") {
      if (!isDraggingRef.current) {
        zTravelRef.current += zVelocityRef.current * dt;
        zVelocityRef.current *= Math.pow(0.9, dt);
        if (Math.abs(zVelocityRef.current) < 0.00001) {
          zVelocityRef.current = 0;
        }
        if (!prefersReduced) {
          // Gentle breathing drift forward
          zTravelRef.current += 0.00045 * dt;
        }
      }
    } else if (currentMode === "infinity") {
      if (!isDraggingRef.current) {
        infinityPhaseRef.current += phaseVelocityRef.current * dt;
        phaseVelocityRef.current *= Math.pow(0.91, dt);
        if (Math.abs(phaseVelocityRef.current) < 0.00005) {
          phaseVelocityRef.current = 0;
        }
        // Slow slightly when hovering a card so it's effortless to inspect/click
        const hoverFactor = hoveredIndexRef.current !== null ? 0.25 : 1;
        if (!prefersReduced) {
          infinityPhaseRef.current += 0.0042 * hoverFactor * dt;
        }
      }
    }

    // Smooth pointer parallax
    const p = pointerRef.current;
    p.x += (p.tx - p.x) * 0.07 * dt;
    p.y += (p.ty - p.y) * 0.07 * dt;

    const spreadX = width * (isMobile ? 0.44 : 0.46);
    const spreadY = height * (isMobile ? 0.39 : 0.41);
    const activeCount = isMobile ? Math.min(count, 10) : count;

    for (let i = 0; i < count; i++) {
      const el = cardRefs.current[i];
      const slot = slots[i];
      if (!el || !slot) continue;

      if (i >= activeCount) {
        if (el.style.display !== "none") {
          el.style.display = "none";
        }
        continue;
      } else if (el.style.display === "none") {
        el.style.display = "";
      }

      if (!cardStateRef.current[i]) {
        const stackOffset = i - activeCount / 2;
        cardStateRef.current[i] = {
          x: stackOffset * 1.3,
          y: stackOffset * -1.0,
          z: 0,
          scale: 0.78,
          blur: 0,
          opacity: 0,
          rot: stackOffset * 0.95,
          rotY: 0,
          hoverScale: 1,
          lastBlur: -1,
        };
      }
      const st = cardStateRef.current[i];

      let tx = 0;
      let ty = 0;
      let tz = 0;
      let tScale = 1;
      let tBlur = 0;
      let tOpacity = 1;
      let tRot = 0;
      let tRotY = 0;
      let zIndex = 20;
      let lerpSpeed = 0.14;

      if (currentMode === "intro-stack") {
        const stackOffset = i - activeCount / 2;
        const introElapsed = performance.now() - introStartRef.current;
        const cardReady = introElapsed >= i * 16;

        tx = stackOffset * 1.3;
        ty = stackOffset * -1.0;
        tScale = isMobile ? 0.9 : 0.98;
        tBlur = 0;
        tOpacity = cardReady ? 1 : 0;
        tRot = stackOffset * 0.95;
        zIndex = 60 + i;
        lerpSpeed = 0.16;
      } else if (currentMode === "field") {
        const unscrambleElapsed =
          unscrambleStartRef.current > 0
            ? performance.now() - unscrambleStartRef.current
            : 9999;
        const isUnscrambling = unscrambleElapsed < 1200;
        const peelDelay = i * 16;

        if (isUnscrambling && unscrambleElapsed < peelDelay) {
          const stackOffset = i - activeCount / 2;
          tx = stackOffset * 1.3;
          ty = stackOffset * -1.0;
          tScale = isMobile ? 0.9 : 0.98;
          tBlur = 0;
          tOpacity = 1;
          tRot = stackOffset * 0.95;
          zIndex = 60 + i;
          lerpSpeed = 0.16;
        } else {
          // Continuous 0 -> 1 Z-loop
          const z = (((slot.baseZ + zTravelRef.current) % 1) + 1) % 1;

          // Perspective expansion as card approaches camera (z: 0 -> 1)
          const perspectiveGain = 0.22 + Math.pow(z, 1.35) * 1.38;
          tx =
            slot.nx * spreadX * perspectiveGain +
            (prefersReduced ? 0 : p.x * (18 + z * 42));
          ty =
            slot.ny * spreadY * perspectiveGain +
            (prefersReduced ? 0 : p.y * (14 + z * 34));

          tScale = 0.14 + Math.pow(z, 1.25) * 1.48;
          tRot = slot.tilt * (0.6 + z * 0.4);
          zIndex = Math.round(z * 100) + 10;

          // Depth-of-field blur only for cards passing right in front of the lens
          if (!isMobile) {
            if (z > 0.82) {
              tBlur = ((z - 0.82) / 0.18) * 6;
            } else {
              tBlur = 0;
            }
          }

          // Smooth fade in at far horizon & fade out as card passes the lens
          if (z < 0.16) {
            tOpacity = z / 0.16;
          } else if (z > 0.84) {
            tOpacity = Math.max(0, 1 - (z - 0.84) / 0.16);
          } else {
            tOpacity = 1;
          }

          // Detect wrap discontinuity only after initial unscramble finishes
          if (!isUnscrambling && Math.abs(tScale - st.scale) > 0.9 && z < 0.2) {
            st.x = tx;
            st.y = ty;
            st.scale = tScale;
            st.opacity = 0;
          }

          // Smoothly ramp lerp speed during initial unscramble for a liquid scatter
          const ramp = isUnscrambling
            ? Math.min(1, (unscrambleElapsed - peelDelay) / 900)
            : 1;
          lerpSpeed = 0.075 + ramp * 0.165;
        }
      } else if (currentMode === "stacking") {
        // Gather into a tight layered stack at the center before flowing into ∞
        const stackOffset = i - activeCount / 2;
        tx = stackOffset * 1.4;
        ty = stackOffset * -1.1 + (isMobile ? 8 : 16);
        tScale = isMobile ? 0.95 : 1.02;
        tBlur = 0;
        tOpacity = 1;
        tRot = stackOffset * 0.85;
        zIndex = 60 + i;
        lerpSpeed = 0.16;
      } else if (isMobile) {
        // Mobile: 3-card spaced curved carousel flowing left-to-right with curved 3D edge tilt
        const pos = -infinityPhaseRef.current * 1.45;
        let d = (((i - pos) % activeCount) + activeCount) % activeCount;
        if (d > activeCount / 2) d -= activeCount;

        const absD = Math.abs(d);
        const isHovered = hoveredIndexRef.current === i;
        const slotStepPx = Math.max(248, width * 0.65);

        tx = d * slotStepPx;
        ty = 36 + d * d * 18;
        tRotY = -d * 22;
        tRot = d * 2.5;
        tScale = Math.max(0.56, 1.04 - absD * 0.25);
        tBlur = 0;
        tOpacity =
          absD > 1.85 ? 0 : absD > 1.35 ? Math.max(0, 1 - (absD - 1.35) / 0.5) : 1;
        zIndex = isHovered ? 240 : Math.round((2 - Math.min(2, absD)) * 80) + 40;
        lerpSpeed = isDraggingRef.current ? 0.42 : 0.16;

        // Snap invisibly off-screen when wrapping from right side back to left side
        if (Math.abs(tx - st.x) > width * 1.2) {
          st.x = tx;
          st.y = ty;
          st.rot = tRot;
          st.rotY = tRotY;
          st.scale = tScale;
          st.opacity = 0;
        }
      } else {
        // Desktop/Tablet: Smooth concave cylindrical ribbon bending toward screen edges
        const pos = -infinityPhaseRef.current * 1.15;
        let d = (((i - pos) % count) + count) % count;
        if (d > count / 2) d -= count;

        const absD = Math.abs(d);
        const signD = d < 0 ? -1 : d > 0 ? 1 : 0;
        const isHovered = hoveredIndexRef.current === i;
        const viewScale = Math.min(
          1.16,
          Math.max(0.62, Math.min(width / 1460, height / 880))
        );

        // Concave bend + optical magnification as outer frames enter the edge glass lenses
        const lensEntrance = Math.max(0, Math.min(1, (absD - 1.35) / 0.85));
        const lensMagnify = 1 + lensEntrance * 0.14;
        const baseStep =
          (368 + Math.min(3, absD) * Math.min(3, absD) * 5) * viewScale;
        const pOffset = prefersReduced ? 0 : p.x * 16;

        tx = d * baseStep + pOffset;
        tz = -85 + 385 * Math.pow(Math.tanh(absD * 0.46), 2);
        ty = Math.min(72, height * 0.088) + (prefersReduced ? 0 : p.y * 10);
        tRotY = -signD * 58 * Math.tanh(absD * 0.48);
        tRot = 0;
        tScale = viewScale * lensMagnify;
        tBlur = 0;
        tOpacity =
          absD > 2.75 ? 0 : absD > 2.25 ? Math.max(0, 1 - (absD - 2.25) / 0.5) : 1;
        zIndex = isHovered ? 240 : Math.round(Math.min(3, absD) * 30) + 40;
        lerpSpeed = 0.16;

        // Snap invisibly off-screen when wrapping from one side back to the other
        if (Math.abs(tx - st.x) > Math.max(width * 1.15, 1300)) {
          st.x = tx;
          st.y = ty;
          st.z = tz;
          st.rot = tRot;
          st.rotY = tRotY;
          st.scale = tScale;
          st.opacity = 0;
        }
      }

      const isHovered = hoveredIndexRef.current === i;
      const targetHoverScale = isHovered
        ? currentMode === "infinity"
          ? isMobile
            ? 1.24
            : 1.07
          : 1.12
        : 1;

      const factor = 1 - Math.pow(1 - lerpSpeed, dt);
      const isCardLoaded = Boolean(cardLoadedRef.current[i]);
      const targetVisibleOpacity = isCardLoaded ? tOpacity : 0;

      st.x += (tx - st.x) * factor;
      st.y += (ty - st.y) * factor;
      st.z += (tz - st.z) * factor;
      st.scale += (tScale - st.scale) * factor;
      st.blur += (tBlur - st.blur) * factor;
      st.opacity += (targetVisibleOpacity - st.opacity) * factor;
      st.rot += (tRot - st.rot) * factor;
      st.rotY += (tRotY - st.rotY) * factor;
      st.hoverScale += (targetHoverScale - st.hoverScale) * (1 - Math.pow(0.78, dt));

      const finalScale = st.scale * st.hoverScale;
      const effectiveBlur = isMobile ? 0 : isHovered ? 0 : st.blur;
      const roundedBlur =
        effectiveBlur > 0.6 ? Math.round(effectiveBlur) : 0;

      const perspectivePx =
        !isMobile && (currentMode === "infinity" || currentMode === "stacking")
          ? 740
          : 950;
      el.style.transform = `perspective(${perspectivePx}px) translate3d(${st.x.toFixed(2)}px, ${st.y.toFixed(2)}px, ${st.z.toFixed(2)}px) rotateY(${st.rotY.toFixed(2)}deg) rotate(${st.rot.toFixed(2)}deg) scale(${finalScale.toFixed(3)})`;
      el.style.opacity = st.opacity.toFixed(3);
      if (roundedBlur !== st.lastBlur) {
        st.lastBlur = roundedBlur;
        el.style.filter = roundedBlur > 0 ? `blur(${roundedBlur}px)` : "none";
      }
      el.style.zIndex = String(isHovered ? 240 : zIndex);
      el.style.pointerEvents = isCardLoaded && st.opacity > 0.2 ? "auto" : "none";
    }
  });

  const isIntroStack = mode === "intro-stack";
  const isInfinity = mode === "infinity";
  const isStacking = mode === "stacking";
  const isMobile = stageSize.width < 640;

  return (
    <section
      ref={heroRef}
      aria-label="Gallery hero"
      className={`relative ${isInfinity || isStacking ? "h-[115vh]" : "h-[100svh]"
        }`}
    >
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onWheel={handleWheel}
        className={`sticky top-0 h-[100svh] w-full overflow-hidden flex flex-col items-center justify-center select-none cursor-grab ${isInfinity || isStacking ? "touch-pan-y" : "touch-none"
          }`}
      >
        {/* Flying Photo Cards (Field -> Stack -> Infinity Loop) */}
        <div className="pointer-events-none absolute inset-0">
          {stageCards.map(({ photo, key }, index) => {
            const isPortrait = slots[index]?.aspect === "portrait";
            return (
              <button
                key={key}
                type="button"
                ref={(el) => {
                  cardRefs.current[index] = el;
                }}
                onPointerEnter={(e) => {
                  if (e.pointerType === "mouse") setHoveredIndex(index);
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType === "mouse") {
                    setHoveredIndex((prev) => (prev === index ? null : prev));
                  }
                }}
                onClick={(e) => {
                  if (dragDistanceRef.current > 6) return;
                  setHoveredIndex(null);
                  onSelectPhoto?.(photo, e.currentTarget.getBoundingClientRect());
                }}
                aria-label={
                  photo.caption
                    ? `${photo.caption} by ${photo.author}`
                    : `View frame by ${photo.author}`
                }
                className={`group pointer-events-auto absolute left-1/2 top-1/2 focus:outline-none ${isMobile && (isInfinity || isStacking)
                  ? "-ml-[112px] -mt-[72px] w-[224px] h-[144px]"
                  : !isMobile && (isInfinity || isStacking)
                    ? "-ml-[175px] -mt-[126px] w-[350px] h-[252px]"
                    : isPortrait
                      ? "-ml-[54px] -mt-[70px] sm:-ml-[72px] sm:-mt-[92px] w-[108px] h-[140px] sm:w-[144px] sm:h-[184px]"
                      : "-ml-[68px] -mt-[46px] sm:-ml-[90px] sm:-mt-[60px] w-[136px] h-[92px] sm:w-[180px] sm:h-[120px]"
                  }`}
                style={{
                  willChange: isMobile ? "transform, opacity" : "transform, opacity, filter",
                  cursor: "inherit",
                }}
              >
                <div
                  className={`relative w-full h-full overflow-hidden bg-[#e5e3de] shadow-md sm:shadow-[0_14px_34px_rgba(0,0,0,0.14),0_2px_8px_rgba(0,0,0,0.06)] ${!isMobile && (isInfinity || isStacking) ? "rounded-[16px]" : "rounded-[6px]"
                    }`}
                >
                  {index < unlockedCount ? (
                    <Image
                      src={photo.url}
                      alt={photo.caption || `Captured by ${photo.author}`}
                      fill
                      sizes="(max-width: 640px) 232px, 460px"
                      loading="eager"
                      fetchPriority={index < BATCH_SIZE ? "high" : "auto"}
                      decoding="async"
                      draggable={false}
                      onLoad={() => handleCardImageSettled(index, true)}
                      onError={() => handleCardImageSettled(index, false)}
                      className="object-cover pointer-events-none select-none"
                    />
                  ) : null}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 px-2.5 py-2 bg-gradient-to-t from-[#111113]/65 via-[#111113]/20 to-transparent opacity-0 sm:group-hover:opacity-100 transition-opacity duration-300 flex items-end justify-between">
                    <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#f1f0ed] truncate max-w-[85%]">
                      {photo.author || "Anonymous"}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Seamless invisible optical glass refraction at screen edges (desktop/tablet concave view only) */}
        {!isMobile &&
          ["left", "right"].map((side) => {
            const isLeft = side === "left";
            const mask = `linear-gradient(to ${isLeft ? "right" : "left"}, rgba(0,0,0,1) 0%, rgba(0,0,0,0.75) 32%, transparent 100%)`;

            return (
              <div
                key={side}
                aria-hidden="true"
                className={`pointer-events-none hidden sm:block absolute inset-y-0 ${isLeft ? "left-0" : "right-0"
                  } z-[150] w-24 md:w-36 lg:w-48 transition-opacity duration-500 ease-out ${isInfinity ? "opacity-100" : "opacity-0"
                  }`}
                style={{
                  backdropFilter: "blur(6px) saturate(185%) contrast(1.04)",
                  WebkitBackdropFilter: "blur(6px) saturate(185%) contrast(1.04)",
                  maskImage: mask,
                  WebkitMaskImage: mask,
                }}
              />
            );
          })}

        {/* Center Editorial Title & Enter Action */}
        <motion.div
          animate={{
            opacity: isIntroStack ? 0 : isStacking ? 0.35 : 1,
            y: isInfinity
              ? -Math.min(
                isMobile ? 185 : 230,
                stageSize.height * (isMobile ? 0.25 : 0.285)
              )
              : isIntroStack
                ? 14
                : 0,
            scale: isInfinity ? (isMobile ? 0.84 : 0.8) : isIntroStack ? 0.96 : 1,
          }}
          transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-[180] text-center px-4 sm:px-6 py-6 max-w-[760px] mx-auto pointer-events-none"
        >
          {/* Vaso liquid glass surface behind headline and Enter CTA over the live 3D field */}
          <Vaso
            depth={isInfinity ? 0 : 0.7}
            blur={1.2}
            dispersion={false}
            specular={0.65}
            light={145}
            className="rounded-[28px] sm:rounded-[40px] px-5 py-7 sm:px-10 sm:py-8 bg-[#f3f6f4]/52"
          >
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 space-y-3"
            >
              <h1 className="relative z-0 mx-auto w-[270px] sm:w-[440px] md:w-[520px] h-[142px] sm:h-[188px] md:h-[212px] -my-[44px] sm:-my-[56px] md:-my-[64px] text-[#111113]">
                {titleRevealed ? (
                  <ParticleText
                    text="Gallery"
                    particleSize={isMobile ? 2 : 2.3}
                    density={3}
                    color="#111113"
                    highlightColor="#ff5a36"
                    highlightMode="motion"
                    shape="circle"
                    intro="gather"
                    scatter={isMobile ? 90 : 140}
                    gatherDuration={1450}
                    stagger={380}
                    clickBurst
                    burstStrength={0.9}
                    pointerRepel={36}
                    repelRadius={105}
                    idleDrift={0}
                    trigger="mount"
                    fontSize="clamp(2.875rem, 7.2vw, 4.9rem)"
                    fontWeight={600}
                    fontFamily="inherit"
                    glow={false}
                    style={{ minHeight: 0 }}
                    className={
                      isIntroStack || isPaused
                        ? "pointer-events-none"
                        : "pointer-events-auto"
                    }
                  />
                ) : (
                  <span className="sr-only">Gallery</span>
                )}
              </h1>
              <div className="relative z-10 mx-auto w-[84vw] max-w-[310px] sm:max-w-none sm:w-[540px] md:w-[600px] h-[104px] sm:h-[96px] md:h-[104px] -my-[24px] sm:-my-[26px] md:-my-[28px] text-[#111113]/85">
                {titleRevealed ? (
                  <WarpText
                    text={
                      isMobile
                        ? "A Public Gallery Space\nto share your stories."
                        : "A Public Gallery Space to share your stories."
                    }
                    color="rgba(17, 17, 19, 0.84)"
                    warpStrength={0.055}
                    warpScale={1.7}
                    speed={0.5}
                    lens="bulge"
                    pointerInfluence={0.36}
                    pointerStrength={0.34}
                    refraction={0.012}
                    chromatic={0}
                    idleDrift={0.12}
                    ripple
                    clickRipple
                    intro
                    fontSize={
                      isMobile
                        ? "clamp(1.25rem, 4.8vw, 1.45rem)"
                        : "clamp(1.45rem, 2.35vw, 1.875rem)"
                    }
                    fontWeight={400}
                    fontFamily="var(--font-instrument-serif), Georgia, serif"
                    letterSpacing="-0.01em"
                    lineHeight={1.15}
                    style={{ minHeight: 0 }}
                    className={`font-serif-italic ${
                      isIntroStack || isPaused
                        ? "pointer-events-none"
                        : "pointer-events-auto"
                    }`}
                  />
                ) : (
                  <span className="sr-only">
                    A Public Gallery Space to share your stories.
                  </span>
                )}
              </div>
            </motion.div>

            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: isIntroStack ? 0 : 1, y: isIntroStack ? 12 : 0 }}
              transition={{ duration: 0.75, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
              onPointerDown={(e) => e.stopPropagation()}
              className={`relative z-20 mt-7 flex justify-center ${isIntroStack ? "pointer-events-none" : "pointer-events-auto"
                }`}
            >
              <NoiseBackground
                animating={isHeroVisible && !isPaused && !isIntroStack}
                containerClassName="w-fit p-2 rounded-full mx-auto backdrop-blur-none bg-[#e8ecea]/90"
                gradientColors={[
                  "rgb(255, 100, 150)",
                  "rgb(100, 150, 255)",
                  "rgb(255, 200, 100)",
                ]}
              >
                <button
                  type="button"
                  onClick={handleEnterClick}
                  className="h-full w-full cursor-pointer rounded-full active:bg-white/60 bg-linear-to-r from-neutral-100 via-neutral-100 to-white px-11 py-3 font-mono text-[13px] sm:text-[14px] font-semibold leading-none tracking-[0.18em] uppercase text-[#111113] shadow-[0px_2px_0px_0px_var(--color-neutral-50)_inset,0px_0.5px_1px_0px_var(--color-neutral-400)] transition-all duration-100 active:scale-98"
                >
                  {isInfinity ? "FIELD VIEW" : isStacking ? "ENTERING…" : "ENTER"}
                </button>
              </NoiseBackground>
            </motion.div>
          </Vaso>
        </motion.div>

        {/* Bottom quiet hint */}
        <div className="pointer-events-none absolute bottom-6 sm:bottom-8 inset-x-0 z-[180] max-w-[1280px] mx-auto px-5 sm:px-10 flex items-center justify-center sm:justify-start">
          <span className="mono-label text-[#6b6b6b]">
            {isInfinity
              ? isMobile
                ? "DRAG OR TAP TO INSPECT"
                : "CONCAVE FLOW · DRAG OR HOVER"
              : "INFINITE SCROLL · PRESS ENTER TO FLOW"}
          </span>
        </div>
      </div>
    </section>
  );
}
