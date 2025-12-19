"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";

type Mood = "chill" | "meh" | "panic";

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

export default function SleepBuddy({
  remainingMg,
  riskTone,
  drinkLabel,
}: {
  remainingMg: number;
  riskTone: "good" | "meh" | "bad";
  drinkLabel?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [pupil, setPupil] = useState({ x: 0, y: 0 }); // px offsets
  const [blink, setBlink] = useState(false);

  const mood: Mood = useMemo(() => {
    if (riskTone === "good") return "chill";
    if (riskTone === "meh") return "meh";
    return "panic";
  }, [riskTone]);

  // Cursor-follow pupils
  useEffect(() => {
    function onMove(e: MouseEvent) {
      const el = containerRef.current;
      if (!el) return;

      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;

      const dx = (e.clientX - cx) / (r.width / 2);
      const dy = (e.clientY - cy) / (r.height / 2);

      // pupil movement range
      const x = clamp(dx * 6, -6, 6);
      const y = clamp(dy * 5, -5, 5);
      setPupil({ x, y });
    }

    window.addEventListener("mousemove", onMove);
    return () => window.removeEventListener("mousemove", onMove);
  }, []);

  // Random blinking
  useEffect(() => {
    const t = setInterval(() => {
      setBlink(true);
      setTimeout(() => setBlink(false), 120);
    }, 2800 + Math.random() * 2400);

    return () => clearInterval(t);
  }, []);

  const caption = useMemo(() => {
    if (mood === "chill") return "We chillin. 😌";
    if (mood === "meh") return "Hmm… maybe wait a bit. 😐";
    return "Absolutely not. Put the phone down. 😭";
  }, [mood]);

  const drinkComment = useMemo(() => {
    const d = (drinkLabel ?? "").toLowerCase();
    if (!d) return "";
    if (d.includes("monster")) return "Monster? Brave choice.";
    if (d.includes("celsius")) return "Celsius has hands, ngl.";
    if (d.includes("espresso")) return "Espresso… bold.";
    if (d.includes("tea")) return "Tea is innocent behavior.";
    if (d.includes("coffee")) return "Coffee: classic chaos.";
    return "";
  }, [drinkLabel]);

  const mouthPath = useMemo(() => {
    // SVG mouth shapes
    if (mood === "chill") return "M 32 52 Q 48 62 64 52"; // smile
    if (mood === "meh") return "M 32 56 Q 48 56 64 56"; // flat
    return "M 32 62 Q 48 48 64 62"; // worried
  }, [mood]);

  const blushOpacity = mood === "panic" ? 0.28 : mood === "meh" ? 0.14 : 0.06;

  return (
    <motion.div
      ref={containerRef}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4"
    >
      <div className="flex items-center gap-4">
        <motion.div
          animate={
            mood === "panic"
              ? { rotate: [0, -2, 2, -2, 2, 0] }
              : mood === "meh"
              ? { rotate: [0, -1, 1, 0] }
              : { rotate: 0 }
          }
          transition={mood === "panic" ? { duration: 0.35 } : { duration: 0.6 }}
          className="shrink-0"
        >
          <svg width="92" height="92" viewBox="0 0 96 96">
            {/* face */}
            <circle cx="48" cy="48" r="38" fill="currentColor" opacity="0.08" />
            <circle cx="48" cy="48" r="36" fill="currentColor" opacity="0.06" />

            {/* cheeks */}
            <circle cx="28" cy="56" r="10" fill="currentColor" opacity={blushOpacity} />
            <circle cx="68" cy="56" r="10" fill="currentColor" opacity={blushOpacity} />

            {/* eyes */}
            <g>
              <ellipse cx="34" cy="40" rx="10" ry={blink ? 1 : 8} fill="currentColor" opacity="0.18" />
              <ellipse cx="62" cy="40" rx="10" ry={blink ? 1 : 8} fill="currentColor" opacity="0.18" />

              {!blink && (
                <>
                  <motion.circle
                    cx={34 + pupil.x}
                    cy={40 + pupil.y}
                    r="3.4"
                    fill="currentColor"
                    opacity="0.6"
                    animate={{ cx: 34 + pupil.x, cy: 40 + pupil.y }}
                    transition={{ type: "spring", stiffness: 240, damping: 18 }}
                  />
                  <motion.circle
                    cx={62 + pupil.x}
                    cy={40 + pupil.y}
                    r="3.4"
                    fill="currentColor"
                    opacity="0.6"
                    animate={{ cx: 62 + pupil.x, cy: 40 + pupil.y }}
                    transition={{ type: "spring", stiffness: 240, damping: 18 }}
                  />
                </>
              )}
            </g>

            {/* mouth */}
            <path d={mouthPath} stroke="currentColor" strokeWidth="4" fill="none" opacity="0.5" strokeLinecap="round" />
          </svg>
        </motion.div>

        <div className="min-w-0">
          <p className="text-sm font-semibold">Sleep Buddy</p>
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-300">
            {caption}{" "}
            <span className="text-neutral-500 dark:text-neutral-400">
              ({Math.round(remainingMg)} mg left)
            </span>
          </p>
          {drinkComment && (
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">{drinkComment}</p>
          )}
        </div>
      </div>
    </motion.div>
  );
}
