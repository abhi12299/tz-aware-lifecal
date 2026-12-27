"use client";

import { ArrowRight, Pause, Play } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { SkyData } from "@/lib/astronomy/feeds";
import {
  dateFromDayOfYear,
  daysInYear,
  formatClock,
  yearProgress,
} from "@/lib/calendar/date";
import { DESIGNS, type DesignId } from "@/lib/designs";
import { DesignPicker } from "./design-picker";
import { InstallationModal } from "./installation-modal";
import { Phone } from "./phone";
import {
  useForecast,
  usePrefersReducedMotion,
  useTerrain,
  useViewer,
} from "./use-device";
import { Wallpaper } from "./wallpaper";

/** How long "Play the day" takes to run through 24 hours. */
const PLAY_SECONDS = 16;
const DAY_MINUTES = 24 * 60;

export function Home({ sky }: { sky: SkyData }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [design, setDesign] = useState<DesignId>("live");
  const [chosenDay, setChosenDay] = useState<number | null>(null);
  const [chosenMinutes, setChosenMinutes] = useState<number | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const viewer = useViewer();
  const forecast = useForecast(viewer);
  const terrain = useTerrain(viewer);
  const reducedMotion = usePrefersReducedMotion();

  // Hold still while a slider moves, then play once it comes to rest.
  // biome-ignore lint/correctness/useExhaustiveDependencies: each move restarts the wait
  useEffect(() => {
    if (!isScrubbing) return;
    const timer = setTimeout(() => setIsScrubbing(false), 350);
    return () => clearTimeout(timer);
  }, [isScrubbing, chosenDay, chosenMinutes]);

  const startMinutes = chosenMinutes ?? viewer?.minutes ?? 0;
  // biome-ignore lint/correctness/useExhaustiveDependencies: only where playing starts matters
  useEffect(() => {
    if (!isPlaying) return;
    let frame = 0;
    let began: number | null = null;
    const step = (time: number) => {
      began ??= time;
      const share = (time - began) / (PLAY_SECONDS * 1000);
      if (share >= 1) {
        setChosenMinutes(startMinutes);
        setIsPlaying(false);
        return;
      }
      const minutes = Math.floor(startMinutes + share * DAY_MINUTES);
      setChosenMinutes(minutes % DAY_MINUTES);
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [isPlaying]);

  const shown = useMemo(
    () =>
      viewer && {
        ...viewer,
        date: chosenDay
          ? dateFromDayOfYear(viewer.date.year, chosenDay)
          : viewer.date,
        minutes: chosenMinutes ?? viewer.minutes,
      },
    [viewer, chosenDay, chosenMinutes],
  );
  const isLive = design === "live";
  const isMoved =
    chosenDay !== null || (isLive && chosenMinutes !== null && !isPlaying);

  const chooseDesign = (next: DesignId) => {
    setIsPlaying(false);
    setDesign(next);
  };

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
            <Phone
              date={shown?.date ?? null}
              time={isLive && shown ? formatClock(shown.minutes) : "9:41 am"}
            >
              {shown && (
                <Wallpaper
                  key={design}
                  design={design}
                  viewer={shown}
                  sky={sky}
                  forecast={forecast}
                  terrain={terrain}
                  motion={!reducedMotion && !isScrubbing && !isPlaying}
                />
              )}
            </Phone>
            <p className="mt-5 text-center text-[13px] leading-relaxed text-[#888]">
              The motion plays here. On your phone it is a still picture, drawn
              again {isLive ? "each time your shortcut runs" : "each day"}.
            </p>
          </div>

          <div className="max-w-xl lg:self-start">
            <DesignPicker
              selected={design}
              onSelect={chooseDesign}
              viewer={viewer}
              sky={sky}
              forecast={forecast}
              terrain={terrain}
            />
            <p className="mt-6 min-h-12 text-sm leading-relaxed text-[#999]">
              {DESIGNS[design].description}
            </p>

            {isLive && (
              <div className="mt-6">
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="time" className="font-medium text-white">
                    Time of day
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsPlaying(!isPlaying)}
                    className="flex min-h-8 items-center gap-2 text-white transition-transform duration-150 ease-out active:scale-[0.97]"
                  >
                    {isPlaying ? (
                      <Pause className="size-3.5 fill-current" />
                    ) : (
                      <Play className="size-3.5 fill-current" />
                    )}
                    {isPlaying ? "Pause" : "Play the day"}
                  </button>
                </div>
                <input
                  id="time"
                  type="range"
                  min={0}
                  max={DAY_MINUTES - 5}
                  step={5}
                  value={shown?.minutes ?? 0}
                  aria-valuetext={
                    shown ? formatClock(shown.minutes) : undefined
                  }
                  onChange={(event) => {
                    setIsPlaying(false);
                    setIsScrubbing(true);
                    setChosenMinutes(event.target.valueAsNumber);
                  }}
                  className="mt-2 h-6 w-full cursor-pointer accent-white scheme-dark"
                />
              </div>
            )}

            <div className="mt-6 flex items-center justify-between text-sm">
              <label htmlFor="day" className="font-medium text-white">
                {isLive ? "Day of the year" : "See it on another day"}
              </label>
              {isMoved && (
                <button
                  type="button"
                  onClick={() => {
                    setChosenDay(null);
                    setChosenMinutes(null);
                  }}
                  className="text-[#999] transition-colors hover:text-white"
                >
                  Back to {isLive ? "now" : "today"}
                </button>
              )}
            </div>
            <input
              id="day"
              type="range"
              min={1}
              max={viewer ? daysInYear(viewer.date.year) : 365}
              value={shown ? yearProgress(shown.date).dayOfYear : 1}
              aria-valuetext={
                shown
                  ? `${shown.date.day}/${shown.date.month}/${shown.date.year}`
                  : undefined
              }
              onChange={(event) => {
                setIsPlaying(false);
                setIsScrubbing(true);
                setChosenDay(event.target.valueAsNumber);
              }}
              className="mt-2 h-6 w-full cursor-pointer accent-white scheme-dark"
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
                Pick a design
              </h3>
              <p className="text-sm text-[#888] leading-relaxed">
                Your iPhone reports its own screen size, so the wallpaper is
                drawn at the exact native resolution. No stretching, no
                cropping.
              </p>
            </div>

            <div>
              <div className="w-8 h-8 flex items-center justify-center text-sm font-bold text-[#FF6B35] border border-[#FF6B35]/20 rounded mb-4">
                2
              </div>
              <h3 className="text-sm font-medium text-white mb-2">
                Add the shortcut
              </h3>
              <p className="text-sm text-[#888] leading-relaxed">
                Download it, choose the wallpaper it should update, and switch
                on its automation. The rest is already filled in.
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
                Your wallpaper is drawn again every morning, or at each hour you
                choose with Live sky.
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
            <a
              href="https://open-meteo.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white/60 transition-colors"
            >
              Weather data by Open-Meteo.com
            </a>
            . Privacy-first. No tracking.
          </p>
        </footer>
      </main>

      <InstallationModal
        open={modalOpen}
        design={design}
        onDesignChange={chooseDesign}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
}
