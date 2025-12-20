"use client";

import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import SleepBuddyBig from "./components/SleepBuddyBig";
import { DRINKS, DrinkOption } from "../lib/caffeine";
import { clamp, remainingCaffeineMg, riskLabel, hoursUntilBelow } from "../lib/caffeineMath";

const springTap = { type: "spring", stiffness: 550, damping: 32 } as const;


const fadeUp = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 10 },
  transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] }, // easeOut-ish
} as const;


function toLocalDatetimeInputValue(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  const yyyy = d.getFullYear();
  const mm = pad(d.getMonth() + 1);
  const dd = pad(d.getDate());
  const hh = pad(d.getHours());
  const min = pad(d.getMinutes());
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

function formatTimeFromNow(hoursFromNow: number) {
  const now = new Date();
  const ms = hoursFromNow * 60 * 60 * 1000;
  const t = new Date(now.getTime() + ms);
  return t.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function hoursSince(isoLocal: string) {
  const t = new Date(isoLocal).getTime();
  const now = Date.now();
  return Math.max(0, (now - t) / (1000 * 60 * 60));
}

const QUICK_DRINKS = [
  { id: "monster", label: "Monster" },
  { id: "redbull", label: "Red Bull" },
  { id: "celsius", label: "Celsius" },
  { id: "coffee", label: "Coffee" },
  { id: "espresso", label: "Espresso" },
  { id: "blacktea", label: "Tea" },
  { id: "coke", label: "Soda" },
  { id: "other", label: "Other" },
] as const;

const HOUR_PRESETS = [0, 0.5, 1, 2, 3, 4, 6, 8, 10, 12] as const;

// Limits
const MAX_COUNT = 20;
const MAX_TOTAL_MG = 4000;
const MAX_MG_PER_SERVING = 2000;

// Advanced: multi-drink entries
type DrinkEntry = {
  id: string;
  drinkId: string;
  sizeIdx: number;
  count: number;
  consumedAt: string; // datetime-local string
  overrideOn: boolean;
  overrideMgPerServing: number;
  query: string; // search input per entry
};

function newEntry(defaultDrinkId = "celsius"): DrinkEntry {
  const d = new Date();
  d.setMinutes(d.getMinutes() - 60);
  return {
    id: crypto.randomUUID(),
    drinkId: defaultDrinkId,
    sizeIdx: 0,
    count: 1,
    consumedAt: d.toISOString().slice(0, 16),
    overrideOn: defaultDrinkId === "other",
    overrideMgPerServing: 200,
    query: "Celsius",
  };
}

function getDrinkById(id: string) {
  return DRINKS.find((d) => d.id === id) ?? DRINKS[0];
}

function mgForDrink(drink: DrinkOption, sizeIdx: number, overrideOn: boolean, overrideMg: number) {
  if (overrideOn || drink.id === "other") return clamp(overrideMg, 0, MAX_MG_PER_SERVING);
  if (drink.sizes && drink.sizes.length > 0) {
    const idx = clamp(sizeIdx, 0, drink.sizes.length - 1);
    return drink.sizes[idx].mg;
  }
  return drink.defaultMg;
}

export default function Home() {
  // Theme
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const saved = (localStorage.getItem("cis_theme") as "light" | "dark" | null) ?? null;
    const prefersDark =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;

    const initial = saved ?? (prefersDark ? "dark" : "light");
    setTheme(initial);
    document.documentElement.classList.toggle("dark", initial === "dark");
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    localStorage.setItem("cis_theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
  }

  // Mode
  const [mode, setMode] = useState<"normal" | "advanced">("normal");

  // Normal mode inputs
  const [drinkId, setDrinkId] = useState<string>("celsius");
  const [sizeIdx, setSizeIdx] = useState<number>(0);
  const [count, setCount] = useState<number>(1);
  const [hoursAgoIdx, setHoursAgoIdx] = useState<number>(2); // ~1h
  const [overrideMgPerServing, setOverrideMgPerServing] = useState<number>(200);

  // Advanced mode: multi entries
  const [entries, setEntries] = useState<DrinkEntry[]>(() => [newEntry("celsius")]);

  // Metabolism
  const [halfLife, setHalfLife] = useState<number>(5.5);
  const [safeThreshold, setSafeThreshold] = useState<number>(30);

  // Normal selected drink
  const normalDrink = useMemo<DrinkOption>(() => {
    return DRINKS.find((d) => d.id === drinkId) ?? DRINKS[0];
  }, [drinkId]);

  // Normal mode: hours
  const hrsNormal = useMemo(() => {
    return HOUR_PRESETS[clamp(hoursAgoIdx, 0, HOUR_PRESETS.length - 1)];
  }, [hoursAgoIdx]);

  // Normal mode: mg per serving
  const mgPerServingNormal = useMemo(() => {
    if (normalDrink.id === "other") return clamp(overrideMgPerServing, 0, MAX_MG_PER_SERVING);
    if (normalDrink.sizes && normalDrink.sizes.length > 0) {
      const idx = clamp(sizeIdx, 0, normalDrink.sizes.length - 1);
      return normalDrink.sizes[idx].mg;
    }
    return normalDrink.defaultMg;
  }, [normalDrink, sizeIdx, overrideMgPerServing]);

  // Totals: mode-aware
  const { totalMg, remaining, rightPanelDrinkLabel } = useMemo(() => {
    if (mode === "normal") {
      const total = clamp(mgPerServingNormal * clamp(count, 1, MAX_COUNT), 0, MAX_TOTAL_MG);
      const rem = remainingCaffeineMg(total, hrsNormal, halfLife);
      return { totalMg: total, remaining: rem, rightPanelDrinkLabel: normalDrink.label };
    }

    // Advanced: sum remaining from each entry
    let total = 0;
    let remSum = 0;

    for (const e of entries) {
      const d = getDrinkById(e.drinkId);
      const mg = mgForDrink(d, e.sizeIdx, e.overrideOn, e.overrideMgPerServing);
      const c = clamp(e.count, 1, MAX_COUNT);
      const entryTotal = clamp(mg * c, 0, MAX_TOTAL_MG);

      total += entryTotal;

      const entryHrs = hoursSince(e.consumedAt);
      remSum += remainingCaffeineMg(entryTotal, entryHrs, halfLife);
    }

    total = clamp(total, 0, MAX_TOTAL_MG);
    remSum = clamp(remSum, 0, MAX_TOTAL_MG);

    return { totalMg: total, remaining: remSum, rightPanelDrinkLabel: "Stack" };
  }, [mode, mgPerServingNormal, count, hrsNormal, halfLife, entries, normalDrink.label]);

  const risk = useMemo(() => riskLabel(remaining, safeThreshold), [remaining, safeThreshold]);

  const hoursToSafe = useMemo(() => hoursUntilBelow(remaining, safeThreshold, halfLife), [
    remaining,
    safeThreshold,
    halfLife,
  ]);

  // Keep normal override sensible when switching drink
  useEffect(() => {
    if (drinkId === "other") {
      setOverrideMgPerServing(150);
    } else {
      const base =
        (DRINKS.find((d) => d.id === drinkId)?.sizes?.[0]?.mg ??
          DRINKS.find((d) => d.id === drinkId)?.defaultMg ??
          150) as number;
      setOverrideMgPerServing(base);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drinkId]);

  const toneClasses =
    risk.tone === "good"
      ? "text-emerald-600 dark:text-emerald-400"
      : risk.tone === "meh"
      ? "text-amber-600 dark:text-amber-400"
      : "text-rose-600 dark:text-rose-400";

  const progressPct = useMemo(() => {
    const denom = Math.max(1, totalMg);
    return clamp((remaining / denom) * 100, 0, 100);
  }, [remaining, totalMg]);

  const normalHoursLabel = useMemo(() => {
    const h = HOUR_PRESETS[clamp(hoursAgoIdx, 0, HOUR_PRESETS.length - 1)];
    if (h === 0) return "Just now";
    if (h === 0.5) return "30 min ago";
    return `${h}h ago`;
  }, [hoursAgoIdx]);

  // CTA light-mode fix (mode-aware classes)
  const ctaOuter =
    "rounded-2xl p-6 border " +
    (risk.tone === "good"
      ? "bg-emerald-50 text-emerald-950 border-emerald-200 dark:bg-emerald-950/45 dark:text-emerald-50 dark:border-emerald-500/30"
      : risk.tone === "meh"
      ? "bg-amber-50 text-amber-950 border-amber-200 dark:bg-amber-950/45 dark:text-amber-50 dark:border-amber-500/30"
      : "bg-rose-50 text-rose-950 border-rose-200 dark:bg-rose-950/45 dark:text-rose-50 dark:border-rose-500/30");

  const ctaPill =
    "text-xs px-3 py-1 rounded-full border " +
    (risk.tone === "good"
      ? "border-emerald-300 bg-emerald-100 text-emerald-900 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-50"
      : risk.tone === "meh"
      ? "border-amber-300 bg-amber-100 text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-50"
      : "border-rose-300 bg-rose-100 text-rose-900 dark:border-rose-400/30 dark:bg-rose-400/10 dark:text-rose-50");

  const ctaMiniCard = "rounded-xl border border-black/10 bg-white/70 p-4 dark:border-white/10 dark:bg-white/5";

  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-50 p-6 sm:p-10">
      <div className="max-w-6xl mx-auto">
        <div className="grid gap-6 lg:grid-cols-[7fr_3fr] lg:items-stretch">
          {/* LEFT COLUMN */}
          <div>
            {/* Header */}
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Can I Sleep Yet?</h1>
                <p className="mt-2 text-neutral-700 dark:text-neutral-300">
                  Quick caffeine reality check. Minimal inputs. Instant answer.
                </p>
              </div>

              <div className="flex flex-col items-end gap-2">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  transition={springTap}
                  onClick={toggleTheme}
                  className="rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 py-2 text-sm hover:bg-neutral-100 dark:hover:bg-neutral-900"
                  aria-label="Toggle dark mode"
                >
                  {theme === "dark" ? "🌙 Dark" : "☀️ Light"}
                </motion.button>

                <div className="flex rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    transition={springTap}
                    onClick={() => setMode("normal")}
                    className={
                      "px-3 py-2 text-sm " +
                      (mode === "normal"
                        ? "bg-neutral-900 text-white dark:bg-white dark:text-black"
                        : "hover:bg-neutral-100 dark:hover:bg-neutral-900")
                    }
                  >
                    Normal
                  </motion.button>
                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    transition={springTap}
                    onClick={() => setMode("advanced")}
                    className={
                      "px-3 py-2 text-sm " +
                      (mode === "advanced"
                        ? "bg-neutral-900 text-white dark:bg-white dark:text-black"
                        : "hover:bg-neutral-100 dark:hover:bg-neutral-900")
                    }
                  >
                    Advanced
                  </motion.button>
                </div>
              </div>
            </div>

            {/* Main Card */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              className="mt-8 rounded-2xl bg-white dark:bg-neutral-900 shadow-sm border border-neutral-100 dark:border-neutral-800 p-5 sm:p-6 space-y-5"
            >
              {/* NORMAL MODE */}
              <AnimatePresence>
                {mode === "normal" && (
                  <motion.div {...fadeUp} className="space-y-5">
                    {/* Drink chips */}
                    <div>
                      <label className="text-sm font-medium">Drink</label>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {QUICK_DRINKS.map((d) => {
                          const active = d.id === drinkId;
                          return (
                            <motion.button
                              key={d.id}
                              type="button"
                              whileHover={{ scale: 1.02 }}
                              whileTap={{ scale: 0.96 }}
                              transition={springTap}
                              onClick={() => {
                                setDrinkId(d.id);
                                setSizeIdx(0);
                                if (d.id === "other") setOverrideMgPerServing(150);
                              }}
                              className={
                                "rounded-full px-4 py-2 text-sm border transition " +
                                (active
                                  ? "bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-black dark:border-white"
                                  : "bg-white dark:bg-neutral-950 border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-900")
                              }
                            >
                              {d.label}
                            </motion.button>
                          );
                        })}
                      </div>

                      {/* Other caffeine input */}
                      <AnimatePresence>
                        {drinkId === "other" && (
                          <motion.div {...fadeUp} className="mt-3">
                            <label className="text-xs text-neutral-500 dark:text-neutral-400">Caffeine per drink (mg)</label>
                            <input
                              className="mt-1 w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-3 text-lg"
                              type="number"
                              min={0}
                              max={MAX_MG_PER_SERVING}
                              value={overrideMgPerServing}
                              onChange={(e) => setOverrideMgPerServing(Number(e.target.value))}
                              placeholder="Example: 160"
                            />
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Time slider */}
                    <div>
                      <div className="flex items-center justify-between">
                        <label className="text-sm font-medium">When?</label>
                        <span className="text-sm font-semibold">{normalHoursLabel}</span>
                      </div>

                      <input
                        className="mt-3 w-full"
                        type="range"
                        min={0}
                        max={HOUR_PRESETS.length - 1}
                        step={1}
                        value={hoursAgoIdx}
                        onChange={(e) => setHoursAgoIdx(Number(e.target.value))}
                      />

                      <div className="mt-2 flex justify-between text-xs text-neutral-500 dark:text-neutral-400">
                        <span>Now</span>
                        <span>12h</span>
                      </div>
                    </div>

                    {/* Qty + mini info */}
                    <div className="grid gap-4 sm:grid-cols-2">   
                      <div>
                        <label className="text-sm font-medium">How many?</label>
                        <div className="mt-2 flex items-center gap-2">
                          <motion.button
                            whileTap={{ scale: 0.95 }}
                            transition={springTap}
                            type="button"
                            onClick={() => setCount((c) => Math.max(1, c - 1))}
                            className="w-12 h-12 rounded-xl border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-900 text-xl"
                            aria-label="Decrease count"
                          >
                            −
                          </motion.button>

                          <input
                            className="flex-1 h-12 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-center text-lg font-semibold"
                            type="number"
                            min={1}
                            max={MAX_COUNT}
                            inputMode="numeric"
                            value={count}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              if (Number.isNaN(v)) return;
                              setCount(clamp(v, 1, MAX_COUNT));
                            }}
                          />

                          <motion.button
                            whileTap={{ scale: 0.95 }}
                            transition={springTap}
                            type="button"
                            onClick={() => setCount((c) => Math.min(MAX_COUNT, c + 1))}
                            className="w-12 h-12 rounded-xl border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-900 text-xl"
                            aria-label="Increase count"
                          >
                            +
                          </motion.button>
                        </div>

                        <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                          Total: {Math.round(totalMg)} mg
                        </p>
                      </div>

                      <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 p-4">
                        <p className="text-sm text-neutral-600 dark:text-neutral-300">Estimated remaining</p>

                        <AnimatePresence mode="popLayout">
                          <motion.p
                            key={Math.round(remaining)}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            transition={{ duration: 0.18 }}
                            className="text-3xl font-bold mt-1"
                          >
                            {Math.round(remaining)} mg
                          </motion.p>
                        </AnimatePresence>

                        <p className={"mt-2 text-sm font-semibold " + toneClasses}>{risk.label}</p>

                        <div className="mt-3 h-2 rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
                          <motion.div
                            className="h-full bg-neutral-900 dark:bg-white"
                            animate={{ width: `${progressPct}%` }}
                            transition={{ type: "spring", stiffness: 220, damping: 26 }}
                          />
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ADVANCED MODE (multi-drink stacking) */}
              <AnimatePresence>
                {mode === "advanced" && (
                  <motion.div {...fadeUp} className="space-y-5">
                    <div className="space-y-4">
                      {entries.map((e, idx) => {
                        const drink = getDrinkById(e.drinkId);

                        const filtered = (() => {
                          const q = e.query.trim().toLowerCase();
                          if (!q) return DRINKS;
                          return DRINKS.filter((d) => d.label.toLowerCase().includes(q));
                        })();

                        const mgPerServing = mgForDrink(drink, e.sizeIdx, e.overrideOn, e.overrideMgPerServing);
                        const entryTotal = clamp(mgPerServing * clamp(e.count, 1, MAX_COUNT), 0, MAX_TOTAL_MG);

                        return (
                          <div
                            key={e.id}
                            className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 p-4"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="text-sm font-semibold">Drink #{idx + 1}</div>

                              <button
                                type="button"
                                onClick={() => setEntries((prev) => prev.filter((x) => x.id !== e.id))}
                                disabled={entries.length === 1}
                                className="text-xs underline text-neutral-600 dark:text-neutral-300 disabled:opacity-40"
                              >
                                Remove
                              </button>
                            </div>

                            <div className="mt-3 grid gap-4 sm:grid-cols-2">
                              {/* Drink picker */}
                              <div>
                                <label className="text-sm font-medium">Drink</label>
                                <input
                                  className="mt-2 w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-3"
                                  value={e.query}
                                  onChange={(ev) =>
                                    setEntries((prev) =>
                                      prev.map((x) => (x.id === e.id ? { ...x, query: ev.target.value } : x))
                                    )
                                  }
                                  placeholder="Search: Monster, Celsius, Espresso…"
                                />

                                <div className="mt-2 max-h-44 overflow-auto rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
                                  {filtered.map((d) => (
                                    <button
                                      key={d.id}
                                      type="button"
                                      onClick={() =>
                                        setEntries((prev) =>
                                          prev.map((x) =>
                                            x.id === e.id
                                              ? {
                                                  ...x,
                                                  drinkId: d.id,
                                                  query: d.label,
                                                  sizeIdx: 0,
                                                  overrideOn: d.id === "other",
                                                  overrideMgPerServing:
                                                    d.sizes?.[0]?.mg ?? d.defaultMg ?? 150,
                                                }
                                              : x
                                          )
                                        )
                                      }
                                      className={
                                        "w-full text-left px-3 py-2 text-sm hover:bg-neutral-100 dark:hover:bg-neutral-800 " +
                                        (d.id === e.drinkId ? "bg-neutral-100 dark:bg-neutral-800" : "")
                                      }
                                    >
                                      <div className="flex items-center justify-between">
                                        <span>{d.label}</span>
                                        <span className="text-xs text-neutral-500 dark:text-neutral-400">
                                          {d.category}
                                        </span>
                                      </div>
                                    </button>
                                  ))}
                                </div>
                              </div>

                              {/* Time */}
                              <div>
                                <label className="text-sm font-medium">When did you drink it?</label>
                                <input
                                    className="mt-2 w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-3 cursor-pointer"
                                    type="datetime-local"
                                    value={e.consumedAt}
                                    onClick={(ev) => {
                                      // Chrome/Edge: opens picker programmatically
                                      // Safari/Firefox: will just ignore this (safe)
                                      (ev.currentTarget as any).showPicker?.();
                                    }}
                                    onFocus={(ev) => {
                                      (ev.currentTarget as any).showPicker?.();
                                    }}
                                    onChange={(ev) =>
                                      setEntries((prev) =>
                                        prev.map((x) => (x.id === e.id ? { ...x, consumedAt: ev.target.value } : x))
                                      )
                                    }
                                  />

                                <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                                  Hours since: {hoursSince(e.consumedAt).toFixed(2)}
                                </p>
                              </div>
                            </div>

                            <div className="mt-4 grid gap-4 sm:grid-cols-3">
                              {/* Size / override */}
                              <div>
                                <label className="text-sm font-medium">Serving / size</label>

                                {drink.id !== "other" && drink.sizes && drink.sizes.length > 0 ? (
                                  <select
                                    className="mt-2 w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-3"
                                    value={e.sizeIdx}
                                    onChange={(ev) =>
                                      setEntries((prev) =>
                                        prev.map((x) =>
                                          x.id === e.id ? { ...x, sizeIdx: Number(ev.target.value) } : x
                                        )
                                      )
                                    }
                                    disabled={e.overrideOn}
                                  >
                                    {drink.sizes.map((s, i) => (
                                      <option key={s.label} value={i}>
                                        {s.label} ({s.mg} mg)
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <div className="mt-2 w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white/70 dark:bg-neutral-900 p-3">
                                    {drink.id === "other" ? "Custom" : `${mgPerServing} mg (typical)`}
                                  </div>
                                )}

                                {drink.id !== "other" && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEntries((prev) =>
                                        prev.map((x) => (x.id === e.id ? { ...x, overrideOn: !x.overrideOn } : x))
                                      )
                                    }
                                    className="mt-2 text-xs underline text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white"
                                  >
                                    {e.overrideOn ? "Use default estimate" : "Edit caffeine (mg)"}
                                  </button>
                                )}

                                {(drink.id === "other" || e.overrideOn) && (
                                  <div className="mt-3">
                                    <label className="text-xs font-medium text-neutral-600 dark:text-neutral-300">
                                      Caffeine per serving (mg)
                                    </label>
                                    <input
                                      className="mt-1 w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-3"
                                      type="number"
                                      min={0}
                                      max={MAX_MG_PER_SERVING}
                                      value={e.overrideMgPerServing}
                                      onChange={(ev) =>
                                        setEntries((prev) =>
                                          prev.map((x) =>
                                            x.id === e.id
                                              ? { ...x, overrideMgPerServing: Number(ev.target.value) }
                                              : x
                                          )
                                        )
                                      }
                                    />
                                  </div>
                                )}
                              </div>

                              {/* Count */}
                              <div>
                                <label className="text-sm font-medium">How many?</label>
                                <div className="mt-2 flex items-center gap-2">
                                  <motion.button
                                    whileTap={{ scale: 0.95 }}
                                    transition={springTap}
                                    type="button"
                                    onClick={() =>
                                      setEntries((prev) =>
                                        prev.map((x) =>
                                          x.id === e.id ? { ...x, count: Math.max(1, x.count - 1) } : x
                                        )
                                      )
                                    }
                                    className="w-12 h-12 rounded-xl border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xl"
                                  >
                                    −
                                  </motion.button>

                                  <input
                                    className="flex-1 h-12 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-center text-lg font-semibold"
                                    type="number"
                                    min={1}
                                    max={MAX_COUNT}
                                    value={e.count}
                                    onChange={(ev) => {
                                      const v = Number(ev.target.value);
                                      if (Number.isNaN(v)) return;
                                      setEntries((prev) =>
                                        prev.map((x) => (x.id === e.id ? { ...x, count: clamp(v, 1, MAX_COUNT) } : x))
                                      );
                                    }}
                                  />

                                  <motion.button
                                    whileTap={{ scale: 0.95 }}
                                    transition={springTap}
                                    type="button"
                                    onClick={() =>
                                      setEntries((prev) =>
                                        prev.map((x) =>
                                          x.id === e.id ? { ...x, count: Math.min(MAX_COUNT, x.count + 1) } : x
                                        )
                                      )
                                    }
                                    className="w-12 h-12 rounded-xl border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xl"
                                  >
                                    +
                                  </motion.button>
                                </div>

                                <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                                  Entry total: {Math.round(entryTotal)} mg
                                </p>
                              </div>

                              {/* Summary box */}
                              <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4">
                                <p className="text-sm text-neutral-600 dark:text-neutral-300">This drink (estimated)</p>
                                <p className="text-2xl font-bold mt-1">{Math.round(entryTotal)} mg</p>
                                <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                                  Counts into total remaining.
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-3">
                      <motion.button
                        whileTap={{ scale: 0.98 }}
                        transition={springTap}
                        type="button"
                        onClick={() => setEntries((prev) => [...prev, newEntry("celsius")])}
                        className="rounded-xl border border-neutral-200 dark:border-neutral-800 px-4 py-2 text-sm hover:bg-neutral-100 dark:hover:bg-neutral-900"
                      >
                        + Add another drink
                      </motion.button>

                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        Total stack: {Math.round(totalMg)} mg
                      </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 p-4">
                        <p className="text-sm font-medium">Metabolism settings</p>

                        <div className="mt-3">
                          <label className="text-xs text-neutral-600 dark:text-neutral-300">
                            Half-life (hours): <span className="font-semibold">{halfLife.toFixed(1)}</span>
                          </label>
                          <input
                            className="mt-2 w-full"
                            type="range"
                            min={3}
                            max={10}
                            step={0.1}
                            value={halfLife}
                            onChange={(e) => setHalfLife(Number(e.target.value))}
                          />
                          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                            Lower clears faster.
                          </p>
                        </div>

                        <div className="mt-4">
                          <label className="text-xs text-neutral-600 dark:text-neutral-300">
                            Safe threshold (mg): <span className="font-semibold">{Math.round(safeThreshold)}</span>
                          </label>
                          <input
                            className="mt-2 w-full"
                            type="range"
                            min={10}
                            max={60}
                            step={1}
                            value={safeThreshold}
                            onChange={(e) => setSafeThreshold(Number(e.target.value))}
                          />
                          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">Under this = “safe”.</p>
                        </div>
                      </div>

                    
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Big CTA result (both modes) */}
              <motion.div
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 22 }}
                className={ctaOuter}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium opacity-90">Sleep suggestion</p>

                  <span className={ctaPill}>Remaining: ~{Math.round(remaining)} mg</span>
                </div>

                {/* HUGE verdict */}
                {/* Big “time to sleep” callout */}
<motion.div
  key={`sleepin-${hoursToSafe}`}
  initial={{ opacity: 0, y: 8 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ type: "spring", stiffness: 260, damping: 20 }}
  className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-4"
>
  <p className="text-xs opacity-80">Estimated time until you can fall asleep</p>

  <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
    <p className="text-2xl sm:text-3xl font-extrabold tracking-tight">
      {hoursToSafe === 0 ? "Now" : `~${hoursToSafe.toFixed(1)} hours`}
    </p>

    <p className="text-sm opacity-85">
      ({hoursToSafe === 0 ? "already in the safe zone" : `around ${formatTimeFromNow(hoursToSafe)}`})
    </p>
  </div>

  {hoursToSafe > 0 && (
    <p className="mt-2 text-xs opacity-80">
      That’s about{" "}
      <span className="font-semibold">
        {Math.round(hoursToSafe * 60)} minutes
      </span>{" "}
      from now.
    </p>
  )}
</motion.div>


                {/* Details */}
                <div className="mt-5 grid gap-3 sm:grid-cols-2 text-sm opacity-95">
                  <div className={ctaMiniCard}>
                    <p className="text-xs opacity-80">Safer zone</p>
                    <p className="mt-1 font-semibold">Under ~{Math.round(safeThreshold)} mg remaining</p>
                  </div>

                  <div className={ctaMiniCard}>
                    <p className="text-xs opacity-80">Estimated safer time</p>
                    <p className="mt-1 font-semibold">{hoursToSafe === 0 ? "now" : formatTimeFromNow(hoursToSafe)}</p>
                  </div>
                </div>

                <p className="mt-4 text-xs opacity-80">Assumes half-life ~{halfLife.toFixed(1)} hours. People vary.</p>
              </motion.div>
            </motion.div>

            <p className="mt-6 text-xs text-neutral-500 dark:text-neutral-400">
              Informational only, not medical advice. If you have heart issues, anxiety, or meds that interact with caffeine,
              be cautious.
            </p>
          </div>

          {/* RIGHT COLUMN (BIG FACE) */}
          <div className="hidden lg:block h-full">
            <SleepBuddyBig remainingMg={remaining} riskTone={risk.tone} drinkLabel={rightPanelDrinkLabel} />
          </div>
        </div>
      </div>
    </main>
  );
}
