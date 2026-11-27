"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { motion } from "motion/react";

export function TextHoverEffect({ text, duration = 0.15 }) {
  const uid = useId().replace(/:/g, "");
  const gradientId = `textGradient-${uid}`;
  const maskGradientId = `revealMask-${uid}`;
  const maskId = `textMask-${uid}`;

  const svgRef = useRef(null);
  const [cursor, setCursor] = useState({ x: null, y: null });
  const [hovered, setHovered] = useState(false);
  const [maskPosition, setMaskPosition] = useState({ cx: "50%", cy: "50%" });

  useEffect(() => {
    if (svgRef.current && cursor.x !== null && cursor.y !== null) {
      const svgRect = svgRef.current.getBoundingClientRect();
      if (svgRect.width > 0 && svgRect.height > 0) {
        const cxPercentage = ((cursor.x - svgRect.left) / svgRect.width) * 100;
        const cyPercentage = ((cursor.y - svgRect.top) / svgRect.height) * 100;
        setMaskPosition({
          cx: `${cxPercentage}%`,
          cy: `${cyPercentage}%`,
        });
      }
    }
  }, [cursor]);

  return (
    <svg
      ref={svgRef}
      width="100%"
      height="100%"
      viewBox="0 0 760 175"
      xmlns="http://www.w3.org/2000/svg"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onMouseMove={(e) => setCursor({ x: e.clientX, y: e.clientY })}
      onTouchMove={(e) => {
        const touch = e.touches?.[0];
        if (touch) {
          setHovered(true);
          setCursor({ x: touch.clientX, y: touch.clientY });
        }
      }}
      className="select-none w-full h-full overflow-visible"
      aria-label={text}
    >
      <defs>
        <linearGradient
          id={gradientId}
          gradientUnits="userSpaceOnUse"
          x1="0%"
          y1="0%"
          x2="100%"
          y2="0%"
        >
          {hovered ? (
            <>
              <stop offset="0%" stopColor="#111113" />
              <stop offset="25%" stopColor="#eab308" />
              <stop offset="50%" stopColor="#ef4444" />
              <stop offset="75%" stopColor="#3b82f6" />
              <stop offset="100%" stopColor="#111113" />
            </>
          ) : (
            <stop offset="0%" stopColor="#111113" />
          )}
        </linearGradient>

        <motion.radialGradient
          id={maskGradientId}
          gradientUnits="userSpaceOnUse"
          r="24%"
          initial={{ cx: "50%", cy: "50%" }}
          animate={maskPosition}
          transition={{ duration, ease: "easeOut" }}
        >
          <stop offset="0%" stopColor="white" />
          <stop offset="100%" stopColor="black" />
        </motion.radialGradient>

        <mask id={maskId}>
          <rect
            x="0"
            y="0"
            width="100%"
            height="100%"
            fill={`url(#${maskGradientId})`}
          />
        </mask>
      </defs>

      {/* Subtle hover ghost stroke */}
      <text
        x="50%"
        y="56%"
        textAnchor="middle"
        dominantBaseline="middle"
        strokeWidth="1.2"
        className="font-sans font-extrabold uppercase tracking-[-0.04em] fill-[#111113]/[0.04] stroke-[#111113]/25 transition-opacity duration-300"
        style={{
          fontSize: "152px",
          opacity: hovered ? 0.9 : 0.35,
        }}
      >
        {text}
      </text>

      {/* Initial animated stroke outline */}
      <motion.text
        x="50%"
        y="56%"
        textAnchor="middle"
        dominantBaseline="middle"
        strokeWidth="1.2"
        className="fill-transparent stroke-[#111113]/45 font-sans font-extrabold uppercase tracking-[-0.04em]"
        style={{ fontSize: "152px" }}
        initial={{ strokeDashoffset: 1200, strokeDasharray: 1200 }}
        whileInView={{
          strokeDashoffset: 0,
          strokeDasharray: 1200,
        }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{
          duration: 2.6,
          ease: [0.22, 1, 0.36, 1],
        }}
      >
        {text}
      </motion.text>

      {/* Cursor-masked spotlight stroke */}
      <text
        x="50%"
        y="56%"
        textAnchor="middle"
        dominantBaseline="middle"
        stroke={`url(#${gradientId})`}
        strokeWidth="2.4"
        mask={`url(#${maskId})`}
        className="fill-transparent font-sans font-extrabold uppercase tracking-[-0.04em] transition-opacity duration-300"
        style={{
          fontSize: "152px",
          opacity: hovered ? 1 : 0,
        }}
      >
        {text}
      </text>
    </svg>
  );
}
