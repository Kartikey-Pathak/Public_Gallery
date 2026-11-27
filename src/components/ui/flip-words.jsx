"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

export function FlipWords({ words = [], duration = 3200, className }) {
  const prefersReduced = useReducedMotion();
  const [currentWord, setCurrentWord] = useState(words[0] || "");
  const [isAnimating, setIsAnimating] = useState(false);

  const startAnimation = useCallback(() => {
    if (words.length <= 1) return;
    const nextIndex = words.indexOf(currentWord) + 1;
    const word = words[nextIndex] || words[0];
    setCurrentWord(word);
    setIsAnimating(true);
  }, [currentWord, words]);

  useEffect(() => {
    if (prefersReduced || words.length <= 1) return;
    if (!isAnimating) {
      const timer = setTimeout(() => {
        startAnimation();
      }, duration);
      return () => clearTimeout(timer);
    }
  }, [isAnimating, duration, startAnimation, prefersReduced, words.length]);

  if (prefersReduced) {
    return (
      <span className={cn("inline-block text-[#111113]", className)}>
        {words[0]}
      </span>
    );
  }

  return (
    <AnimatePresence
      onExitComplete={() => {
        setIsAnimating(false);
      }}
    >
      <motion.span
        key={currentWord}
        initial={{
          opacity: 0,
          y: 10,
        }}
        animate={{
          opacity: 1,
          y: 0,
        }}
        transition={{
          type: "spring",
          stiffness: 110,
          damping: 16,
        }}
        exit={{
          opacity: 0,
          y: -26,
          filter: "blur(6px)",
          scale: 1.08,
          position: "absolute",
        }}
        className={cn(
          "z-10 inline-block relative text-[#111113]",
          className
        )}
      >
        {currentWord.split(" ").map((word, wordIndex, wordArr) => (
          <motion.span
            key={`${word}-${wordIndex}`}
            initial={{ opacity: 0, y: 10, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{
              delay: wordIndex * 0.22,
              duration: 0.3,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="inline-block whitespace-nowrap"
          >
            {word.split("").map((letter, letterIndex) => (
              <motion.span
                key={`${word}-${letterIndex}`}
                initial={{ opacity: 0, y: 8, filter: "blur(6px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                transition={{
                  delay: wordIndex * 0.22 + letterIndex * 0.035,
                  duration: 0.24,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="inline-block"
              >
                {letter}
              </motion.span>
            ))}
            {wordIndex < wordArr.length - 1 ? (
              <span className="inline-block">&nbsp;</span>
            ) : null}
          </motion.span>
        ))}
      </motion.span>
    </AnimatePresence>
  );
}
