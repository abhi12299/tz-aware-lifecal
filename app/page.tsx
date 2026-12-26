"use client";

import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import {
  dateFromDayOfYear,
  daysInYear,
  yearProgress,
} from "@/lib/calendar/date";
import { DESIGNS, type DesignId } from "@/lib/designs";
import { DesignPicker } from "./components/design-picker";
import { InstallationModal } from "./components/installation-modal";
import { Phone } from "./components/phone";
import { usePrefersReducedMotion, useToday } from "./components/use-device";
import { Wallpaper } from "./components/wallpaper";

export default function Home() {
  const [modalOpen, setModalOpen] = useState(false);
  const [design, setDesign] = useState<DesignId>("daylight");
  const [chosenDay, setChosenDay] = useState<number | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const today = useToday();
  const reducedMotion = usePrefersReducedMotion();

  // Hold still while the slider moves, then play once it comes to rest.
  // biome-ignore lint/correctness/useExhaustiveDependencies: each move restarts the wait
  useEffect(() => {
    if (!isScrubbing) return;
    const timer = setTimeout(() => setIsScrubbing(false), 350);
    return () => clearTimeout(timer);
  }, [isScrubbing, chosenDay]);

  const shown =
    today && chosenDay
      ? { ...today, date: dateFromDayOfYear(today.date.year, chosenDay) }
      : today;
  const isAnotherDay =
    today !== null &&
    chosenDay !== null &&
    chosenDay !== yearProgress(today.date).dayOfYear;

  return (
    <div className="min-h-screen bg-[#08080a] text-white">
      {/* Subtle radial gradient behind the hero */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[600px] bg-[radial-gradient(ellipse_at_center,rgba(255,107,53,0.04)_0%,transparent_70%)]" />
      </div>

      {/* Nav */}
      <nav className="relative z-10 flex items-center justify-between px-6 sm:px-10 py-6 max-w-5xl mx-auto">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-[#FF6B35]" />
          <span className="text-sm font-medium tracking-tight text-white/90">
            lifecal
          </span>
        </div>
        <a
          href="https://github.com/abhi12299/tz-aware-lifecal"
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-white/30 hover:text-white/60 transition-colors"
        >
          GitHub
        </a>
      </nav>

      {/* Hero */}
      <main className="relative z-10 max-w-5xl mx-auto px-6 sm:px-10">
        <div className="grid items-center gap-x-20 gap-y-12 pt-10 pb-24 sm:pt-16 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="max-w-xl lg:self-end">
            <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold tracking-tight leading-[1.1] text-white">
              See your year
              <br />
              <span className="text-white/40">fade into view.</span>
            </h1>
            <p className="mt-6 text-base sm:text-lg text-[#999] leading-relaxed max-w-md">
              A lock screen that redraws itself every morning, so you can tell
              how much of the year is left at a glance.
            </p>
          </div>

          <div className="mx-auto w-full max-w-[240px] sm:max-w-[320px] lg:row-span-2">
            <Phone date={shown?.date ?? null}>
              {shown && (
                <Wallpaper
                  key={design}
                  design={design}
                  {...shown}
                  motion={!reducedMotion && !isScrubbing}
                />
              )}
            </Phone>
            <p className="mt-5 text-center text-[13px] leading-relaxed text-[#888]">
              The motion plays here. On your phone it is a still picture, drawn
              again each day.
            </p>
          </div>

          <div className="max-w-xl lg:self-start">
            <DesignPicker
              selected={design}
              onSelect={setDesign}
              today={today}
            />
            <p className="mt-6 min-h-12 text-sm leading-relaxed text-[#999]">
              {DESIGNS[design].description}
            </p>

            <div className="mt-6 flex items-center justify-between text-sm">
              <label htmlFor="day" className="font-medium text-white">
                See it on another day
              </label>
              {isAnotherDay && (
                <button
                  type="button"
                  onClick={() => setChosenDay(null)}
                  className="text-[#999] transition-colors hover:text-white"
                >
                  Back to today
                </button>
              )}
            </div>
            <input
              id="day"
              type="range"
              min={1}
              max={today ? daysInYear(today.date.year) : 365}
              value={shown ? yearProgress(shown.date).dayOfYear : 1}
              aria-valuetext={
                shown
                  ? `${shown.date.day}/${shown.date.month}/${shown.date.year}`
                  : undefined
              }
              onChange={(event) => {
                setIsScrubbing(true);
                setChosenDay(event.target.valueAsNumber);
              }}
              className="mt-3 h-6 w-full cursor-pointer accent-white scheme-dark"
            />

            <div className="flex flex-col sm:flex-row items-start gap-3 mt-8">
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="group flex items-center gap-2.5 px-6 py-3 bg-white text-black text-sm font-medium rounded-lg hover:bg-white/90 transition-[background-color,transform] duration-150 ease-out active:scale-[0.97]"
              >
                Set up wallpaper
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </button>
              <a
                href="#how-it-works"
                className="flex items-center px-6 py-3 text-sm text-white/40 hover:text-white/60 transition-colors"
              >
                How it works
              </a>
            </div>
          </div>
        </div>

        {/* How it works */}
        <section id="how-it-works" className="py-20 border-t border-white/5">
          <h2 className="text-xs font-semibold text-[#888] uppercase tracking-widest mb-12">
            How it works
          </h2>

          <div className="grid sm:grid-cols-3 gap-10">
            <div>
              <div className="w-8 h-8 flex items-center justify-center text-sm font-bold text-[#FF6B35] border border-[#FF6B35]/20 rounded mb-4">
                1
              </div>
              <h3 className="text-sm font-medium text-white mb-2">
                Pick a design and your iPhone
              </h3>
              <p className="text-sm text-[#888] leading-relaxed">
                Select your model so the wallpaper renders at the exact native
                resolution. No stretching, no cropping.
              </p>
            </div>

            <div>
              <div className="w-8 h-8 flex items-center justify-center text-sm font-bold text-[#FF6B35] border border-[#FF6B35]/20 rounded mb-4">
                2
              </div>
              <h3 className="text-sm font-medium text-white mb-2">
                Create an automation
              </h3>
              <p className="text-sm text-[#888] leading-relaxed">
                A Shortcuts automation runs once a day, fetches the latest
                calendar image, and sets it as your lock screen.
              </p>
            </div>

            <div>
              <div className="w-8 h-8 flex items-center justify-center text-sm font-bold text-[#FF6B35] border border-[#FF6B35]/20 rounded mb-4">
                3
              </div>
              <h3 className="text-sm font-medium text-white mb-2">
                Watch the year move
              </h3>
              <p className="text-sm text-[#888] leading-relaxed">
                Every morning your wallpaper is drawn again for the new day, in
                the design you picked.
              </p>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="py-10 border-t border-white/5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-[#FF6B35]" />
            <span className="text-xs text-white/40">lifecal</span>
          </div>
          <p className="text-xs text-white/30">
            Time-aware. Privacy-first. No tracking.
          </p>
        </footer>
      </main>

      <InstallationModal
        open={modalOpen}
        design={design}
        onDesignChange={setDesign}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
}
