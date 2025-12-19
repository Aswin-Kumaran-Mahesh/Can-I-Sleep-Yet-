"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";

type Props = {
  remainingMg: number;
  riskTone: "good" | "meh" | "bad";
  drinkLabel: string;
};

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

export default function SleepBuddyBig({ remainingMg, riskTone, drinkLabel }: Props) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [mouse, setMouse] = useState({ x: 0, y: 0 });
  const [eye, setEye] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const onMove = (e: MouseEvent) => setMouse({ x: e.clientX, y: e.clientY });
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, []);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;

    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;

    const dx = mouse.x - cx;
    const dy = mouse.y - cy;

    const max = 7; // pupil travel
    setEye({
      x: clamp(dx / 260, -1, 1) * max,
      y: clamp(dy / 260, -1, 1) * max,
    });
  }, [mouse]);

  const ui = useMemo(() => {
    if (riskTone === "good") return { title: "Safe. Go sleep.", sub: "Low caffeine zone.", mode: "sleep" as const };
    if (riskTone === "meh") return { title: "Kinda safe-ish.", sub: "You might doze off.", mode: "meh" as const };
    return { title: "Not safe. You’re cooked.", sub: "Brain still in 4K.", mode: "wired" as const };
  }, [riskTone]);

  const blink = useMemo(() => {
    // Blink settings per mode
    if (ui.mode === "wired") {
      return {
        duration: 2.3,
        times: [0, 0.62, 0.66, 0.70, 1], // blink sooner + snappier
      };
    }
    if (ui.mode === "meh") {
      return {
        duration: 3.6,
        times: [0, 0.72, 0.76, 0.80, 1],
      };
    }
    return {
      duration: 4.8,
      times: [0, 0.78, 0.82, 0.86, 1],
    };
  }, [ui.mode]);

  const breathe =
    ui.mode === "sleep"
      ? { scale: [1, 1.02, 1] }
      : ui.mode === "meh"
      ? { scale: [1, 1.008, 1] }
      : { scale: 1 };

  const microJitter =
    ui.mode === "wired"
      ? { x: [0, -0.8, 0.8, -0.6, 0.6, 0], y: [0, 0.4, -0.4, 0.3, -0.3, 0] }
      : { x: 0, y: 0 };

  return (
    <div className="sticky top-10">
      <div
        ref={boxRef}
        className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 shadow-sm"
      >
        <div className="text-sm text-neutral-500 dark:text-neutral-400">SleepBuddy</div>

        <div className="mt-5 flex items-center justify-center">
          <motion.div
            animate={{ ...microJitter, ...breathe } as any}
            transition={{
              duration: ui.mode === "wired" ? 0.55 : 2.8,
              repeat: ui.mode === "wired" ? Infinity : Infinity,
              ease: "easeInOut",
            }}
            className="w-[300px] h-[250px] flex items-center justify-center"
          >
            <svg width="270" height="230" viewBox="0 0 270 230" className="overflow-visible">
              <defs>
                {/* Background blob */}
                <radialGradient id="blobG" cx="40%" cy="30%" r="75%">
                  <stop offset="0%" stopColor="#BFD7FF" stopOpacity="0.85" />
                  <stop offset="55%" stopColor="#E7C6FF" stopOpacity="0.55" />
                  <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </radialGradient>

                {/* Face shading */}
                <radialGradient id="skin" cx="38%" cy="30%" r="75%">
                  <stop offset="0%" stopColor="#FFF2C6" />
                  <stop offset="70%" stopColor="#F7DC86" />
                  <stop offset="100%" stopColor="#F0CF6B" />
                </radialGradient>

                {/* Hair */}
                <linearGradient id="hair" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1A1A1A" />
                  <stop offset="100%" stopColor="#0B0B0B" />
                </linearGradient>

                <filter id="softShadow" x="-50%" y="-50%" width="200%" height="200%">
                  <feDropShadow dx="0" dy="10" stdDeviation="12" floodColor="#000" floodOpacity="0.16" />
                </filter>

                {/* Eye shine */}
                <radialGradient id="eyeWhite" cx="30%" cy="25%" r="75%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
                  <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.9" />
                </radialGradient>
              </defs>

              {/* Blob behind head */}
              <motion.ellipse
                cx="135"
                cy="108"
                rx="105"
                ry="85"
                fill="url(#blobG)"
                animate={ui.mode === "sleep" ? { rx: [105, 108, 105], ry: [85, 88, 85] } : { rx: 105, ry: 85 }}
                transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
              />

              {/* Head */}
              <g filter="url(#softShadow)">
                <circle cx="135" cy="112" r="76" fill="url(#skin)" />
                {/* cheek blush (anime-ish) */}
                <ellipse cx="96" cy="140" rx="16" ry="10" fill="#FF7AA2" opacity="0.18" />
                <ellipse cx="174" cy="140" rx="16" ry="10" fill="#FF7AA2" opacity="0.18" />

                {/* Hair cap */}
                <path
                  d="M58 118 C58 54, 212 54, 212 118 L212 118 L58 118 Z"
                  fill="url(#hair)"
                  opacity="0.95"
                />
                <path d="M58 118 C58 56, 212 56, 212 118" stroke="#000" strokeOpacity="0.12" strokeWidth="3" fill="none" />

                {/* BIGGER eyes */}
                <g>
                  {/* eyeballs */}
                    <ellipse cx="110" cy="118" rx="28" ry="18" fill="url(#eyeWhite)" />
                    <ellipse cx="160" cy="118" rx="28" ry="18" fill="url(#eyeWhite)" />


                  {/* pupils (track cursor) */}
                  <motion.circle
                    r="8"
                    fill="#101010"
                    animate={{ cx: 110 + eye.x, cy: 118 + eye.y }}
                    transition={{ type: "spring", stiffness: 220, damping: 18 }}
                  />
                  <motion.circle
                    r="8"
                    fill="#101010"
                    animate={{ cx: 160 + eye.x, cy: 118 + eye.y }}
                    transition={{ type: "spring", stiffness: 220, damping: 18 }}
                  />

                  {/* highlights */}
                  <motion.circle
                    r="3.2"
                    fill="#FFFFFF"
                    opacity="0.9"
                    animate={{ cx: 110 + eye.x - 3, cy: 118 + eye.y - 4 }}
                    transition={{ type: "spring", stiffness: 220, damping: 18 }}
                  />
                  <motion.circle
                    r="3.2"
                    fill="#FFFFFF"
                    opacity="0.9"
                    animate={{ cx: 160 + eye.x - 3, cy: 118 + eye.y - 4 }}
                    transition={{ type: "spring", stiffness: 220, damping: 18 }}
                  />

                  {/* eyelids for blink */}
                  <motion.rect
                    x="86"
                    y="98"
                    width="48"
                    height="0"
                    rx="14"
                    fill="#EFCF6F"
                    animate={{ height: [0, 0, 22, 0, 0], y: [98, 98, 110, 98, 98] }}
                    transition={{ duration: blink.duration, times: blink.times, repeat: Infinity }}
                    opacity="0.98"
                  />
                  <motion.rect
                    x="136"
                    y="98"
                    width="48"
                    height="0"
                    rx="14"
                    fill="#EFCF6F"
                    animate={{ height: [0, 0, 22, 0, 0], y: [98, 98, 110, 98, 98] }}
                    transition={{ duration: blink.duration, times: blink.times, repeat: Infinity }}
                    opacity="0.98"
                  />
                </g>

                {/* Mouth (cute + readable) */}
                {ui.mode === "sleep" ? (
                  <path d="M126 156 C135 164, 144 164, 153 156" stroke="#9B3C3C" strokeWidth="5" fill="none" />
                ) : ui.mode === "meh" ? (
                  <path d="M124 158 C135 154, 146 154, 156 158" stroke="#9B3C3C" strokeWidth="5" fill="none" />
                ) : (
                  <path d="M124 158 C135 170, 146 170, 156 158" stroke="#9B3C3C" strokeWidth="5" fill="none" />
                )}
              </g>

              {/* Prop (vector, clean) */}
              {ui.mode === "wired" && (
                <g transform="translate(112, 176)">
                  <path d="M0 10 Q23 0 46 10 V38 Q23 48 0 38 Z" fill="#C9B6EA" opacity="0.95" />
                  <path d="M7 14 Q23 9 39 14 V30 Q23 35 7 30 Z" fill="#6B4C4C" opacity="0.9" />
                  <path d="M46 16 Q60 16 60 27 Q60 38 46 38" stroke="#C9B6EA" strokeWidth="8" fill="none" />
                </g>
              )}

              {ui.mode === "meh" && (
                <g transform="translate(100, 178)">
                  <path d="M0 12 Q20 2 40 12 V46 Q20 56 0 46 Z" fill="#B7D6FF" opacity="0.95" />
                  <path d="M40 12 Q60 2 80 12 V46 Q60 56 40 46 Z" fill="#CFE4FF" opacity="0.95" />
                  <path d="M40 12 V46" stroke="#1A1A1A" strokeOpacity="0.18" strokeWidth="2" />
                </g>
              )}

              {ui.mode === "sleep" && (
                <g transform="translate(96, 178)">
                  <rect x="0" y="10" width="90" height="34" rx="16" fill="#E8E8E8" opacity="0.95" />
                  <rect x="10" y="16" width="70" height="22" rx="12" fill="#FFFFFF" opacity="0.6" />
                </g>
              )}

              {/* Zzz */}
              {ui.mode === "sleep" && (
                <motion.g
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: [0, 1, 0], y: [8, -8, -18] }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }}
                >
                  <text x="208" y="44" fontSize="14" fill="#7A7A7A">
                    zzz
                  </text>
                </motion.g>
              )}
            </svg>
          </motion.div>
        </div>

<div className="mt-2 text-center">
  {/* BIG obvious headline */}
  <motion.div
    key={ui.title} // re-animate when the message changes
    initial={{ opacity: 0, y: 10, scale: 0.98 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    transition={{ type: "spring", stiffness: 260, damping: 18 }}
    className="mx-auto"
  >
    <motion.h2
      animate={
        ui.mode === "wired"
          ? { scale: [1, 1.05, 1], rotate: [0, -0.6, 0.6, 0] }
          : ui.mode === "meh"
          ? { scale: [1, 1.02, 1] }
          : { scale: [1, 1.015, 1] }
      }
      transition={{
        duration: ui.mode === "wired" ? 0.7 : 1.6,
        repeat: Infinity,
        ease: "easeInOut",
      }}
      className={
        "text-3xl sm:text-4xl font-extrabold tracking-tight " +
        (ui.mode === "wired"
          ? "text-rose-500"
          : ui.mode === "meh"
          ? "text-amber-400"
          : "text-emerald-400")
      }
    >
      {ui.title}
    </motion.h2>
  </motion.div>

  {/* secondary info */}
  <motion.p
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    transition={{ delay: 0.08 }}
    className="mt-3 text-base sm:text-lg text-neutral-300"
  >
    {drinkLabel} • ~{Math.round(remainingMg)} mg remaining
  </motion.p>

  <p className="mt-1 text-sm text-neutral-400">{ui.sub}</p>
</div>

      </div>
    </div>
  );
}
