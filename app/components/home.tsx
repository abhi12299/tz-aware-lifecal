"use client";

import { Maximize2, Pause, Play, RotateCcw } from "lucide-react";
import { type CSSProperties, useEffect, useMemo, useState } from "react";
import type { SkyData } from "@/lib/astronomy/feeds";
import {
  dateFromDayOfYear,
  daysInYear,
  formatClock,
  momentInTimezone,
  yearProgress,
} from "@/lib/calendar/date";
import { DESIGNS, type DesignId, isHourly } from "@/lib/designs";
import { weatherAt } from "@/lib/weather/forecast";
import { DesignPicker } from "./design-picker";
import { InstallationModal } from "./installation-modal";
import { Phone } from "./phone";
import { Sheet } from "./sheet";
import {
  useDrawings,
  useFestivals,
  useForecast,
  usePrefersReducedMotion,
  useTerrain,
  useViewer,
} from "./use-device";
import { Wallpaper } from "./wallpaper";

/** How long "Play the day" takes to run through 24 hours. */
const PLAY_SECONDS = 16;
const DAY_MINUTES = 24 * 60;

const STEPS = [
  {
    title: "Pick a design",
    text: "Your iPhone reports its own screen size, so the wallpaper is drawn at the exact native resolution. No stretching, no cropping.",
  },
  {
    title: "Add the Shortcut",
    text: "Download it, choose the wallpaper it should update, and switch on its automation. The rest is already filled in.",
  },
  {
    title: "Choose when it updates",
    text: "Your wallpaper is a still picture. The Shortcut draws it again every morning, or at each hour you choose with a design that follows the day.",
  },
];

/** One of the two sliders, with what it is set to beside its name. */
function Slider({
  id,
  label,
  value,
  min,
  max,
  step,
  text,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  text: string;
  onChange: (value: number) => void;
}) {
  const share = (value - min) / (max - min);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4 text-base leading-[22px]">
        <label htmlFor={id} className="text-soft">
          {label}
        </label>
        <span aria-hidden="true" className="font-medium tabular-nums">
          {text}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={text}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        className="range"
        // The white part of the line ends under the middle of the thumb.
        style={
          {
            "--at": `calc(10px + ${share} * (100% - 20px))`,
          } as CSSProperties
        }
      />
    </div>
  );
}

export function Home({ sky }: { sky: SkyData }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [isLarge, setIsLarge] = useState(false);
  const [design, setDesign] = useState<DesignId>("live");
  const [chosenDay, setChosenDay] = useState<number | null>(null);
  const [chosenMinutes, setChosenMinutes] = useState<number | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const viewer = useViewer();
  const found = useForecast(viewer);
  const forecast = found ?? null;
  const terrain = useTerrain(viewer) ?? null;
  const festivals = useFestivals(viewer) ?? null;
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
  const drawings = useDrawings(festivals, shown?.date);
  const isLive = isHourly(design);
  const isMoved =
    chosenDay !== null || (isLive && chosenMinutes !== null && !isPlaying);

  const { name, description } = DESIGNS[design];
  const clock = shown ? formatClock(shown.minutes) : "";
  const date = shown
    ? new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(Date.UTC(shown.date.year, shown.date.month - 1, shown.date.day))
    : "";
  const hasWeather =
    shown &&
    forecast &&
    weatherAt(
      forecast,
      momentInTimezone(shown.date, shown.minutes, shown.timezone),
      shown.timezone,
    );

  const chooseDesign = (next: DesignId) => {
    setIsPlaying(false);
    setDesign(next);
  };
  const phone = (width?: number) => (
    <Phone
      date={shown?.date ?? null}
      time={isLive && shown ? clock : "9:41 am"}
      description={`Preview of the ${name} wallpaper on ${date}${isLive ? ` at ${clock}` : ""}`}
    >
      {shown && (
        <Wallpaper
          key={design}
          design={design}
          viewer={shown}
          sky={sky}
          forecast={forecast}
          terrain={terrain}
          festivals={festivals}
          drawings={drawings}
          width={width}
          motion={!reducedMotion && !isScrubbing && !isPlaying}
        />
      )}
    </Phone>
  );

  return (
    <div className="mx-auto min-h-screen max-w-[1064px] px-4 min-[760px]:px-6 min-[900px]:px-8">
      <nav className="flex h-14 items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-ember" />
          <span className="text-base font-medium tracking-tight">lifecal</span>
        </div>
        <a
          href="https://github.com/abhi12299/tz-aware-lifecal"
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-11 items-center text-sm text-quiet transition-colors hover:text-ink"
        >
          GitHub
        </a>
      </nav>

      <main>
        <div className="stage pt-4 pb-14 min-[760px]:pt-8 min-[760px]:pb-20">
          <div className="intro">
            <h1 className="text-[30px] leading-[34px] font-semibold tracking-[-0.03em] text-balance min-[360px]:text-[34px] min-[360px]:leading-[38px] min-[900px]:text-[52px] min-[900px]:leading-14">
              Awesome wallpapers for your phone
            </h1>
            <p className="mt-3 max-w-md text-base leading-6 text-soft min-[900px]:text-lg min-[900px]:leading-[27px]">
              Choose an iPhone wallpaper. A Shortcut updates it daily, or at the
              hours you choose for a design that follows the day.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-1">
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="min-h-12 rounded-[10px] bg-ink px-6 text-base font-medium text-[#101116] transition-[background-color,transform] duration-150 ease-out hover:bg-white active:scale-[0.97]"
              >
                Set up wallpaper
              </button>
              <a
                href="#how-it-works"
                className="flex min-h-11 items-center text-base text-soft underline decoration-edge underline-offset-4 transition-colors hover:text-ink"
              >
                How it works
              </a>
            </div>
          </div>

          <div className="phone">
            {phone()}
            <button
              type="button"
              onClick={() => setIsLarge(true)}
              className="mx-auto mt-1 flex min-h-11 items-center gap-2 text-sm text-soft min-[760px]:hidden"
            >
              <Maximize2 className="size-3.5" />
              View full size
            </button>
          </div>

          <div className="picker">
            <DesignPicker
              selected={design}
              onSelect={chooseDesign}
              viewer={viewer}
              sky={sky}
              forecast={forecast}
              terrain={terrain}
              festivals={festivals}
              drawings={drawings}
            />
          </div>

          <div className="controls max-w-xl">
            <p className="text-base leading-6 text-soft">{description}</p>

            <section aria-labelledby="preview" className="mt-5">
              <div className="flex min-h-11 items-center justify-between gap-4">
                <h2 id="preview" className="text-[17px] leading-6 font-medium">
                  Preview
                </h2>
                <div className="flex gap-5 text-base">
                  {isMoved && (
                    <button
                      type="button"
                      onClick={() => {
                        setChosenDay(null);
                        setChosenMinutes(null);
                      }}
                      className="flex min-h-11 items-center gap-2 text-soft transition-colors hover:text-ink"
                    >
                      <RotateCcw className="size-3.5" />
                      {isLive ? "Now" : "Today"}
                    </button>
                  )}
                  {isLive && (
                    <button
                      type="button"
                      onClick={() => setIsPlaying(!isPlaying)}
                      className="flex min-h-11 items-center gap-2 transition-transform duration-150 ease-out active:scale-[0.97]"
                    >
                      {isPlaying ? (
                        <Pause className="size-3.5 fill-current" />
                      ) : (
                        <Play className="size-3.5 fill-current" />
                      )}
                      {isPlaying ? "Pause" : "Play the day"}
                    </button>
                  )}
                </div>
              </div>
              {isLive && (
                <Slider
                  id="time"
                  label="Time"
                  min={0}
                  max={DAY_MINUTES - 5}
                  step={5}
                  value={shown?.minutes ?? 0}
                  text={clock}
                  onChange={(minutes) => {
                    setIsPlaying(false);
                    setIsScrubbing(true);
                    setChosenMinutes(minutes);
                  }}
                />
              )}
              <Slider
                id="day"
                label="Date"
                min={1}
                max={viewer ? daysInYear(viewer.date.year) : 365}
                value={shown ? yearProgress(shown.date).dayOfYear : 1}
                text={date}
                onChange={(day) => {
                  setIsPlaying(false);
                  setIsScrubbing(true);
                  setChosenDay(day);
                }}
              />
              <p className="mt-1 text-sm leading-5 text-quiet">
                {isLive
                  ? "These only change the preview, which uses your time zone. On your iPhone, the Shortcut uses your location if you allow it."
                  : "This only changes the preview."}
                {isLive &&
                  found !== undefined &&
                  !hasWeather &&
                  (found
                    ? " There is no forecast for this moment, so the weather is left out."
                    : " Weather is unavailable for this preview.")}
              </p>
            </section>
          </div>
        </div>

        <section
          id="how-it-works"
          className="border-t border-line py-14 min-[760px]:py-16"
        >
          <h2 className="text-[22px] leading-7 font-semibold tracking-tight">
            How it works
          </h2>
          <ol className="mt-6 grid gap-6 min-[760px]:grid-cols-3 min-[760px]:gap-10">
            {STEPS.map(({ title, text }, i) => (
              <li key={title} className="flex gap-4 min-[760px]:block">
                <span
                  aria-hidden="true"
                  className="text-[17px] leading-6 font-semibold text-ember tabular-nums"
                >
                  {i + 1}
                </span>
                <div>
                  <h3 className="text-[17px] leading-6 font-medium min-[760px]:mt-2">
                    {title}
                  </h3>
                  <p className="mt-1 text-base leading-6 text-soft">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="flex flex-col gap-3 border-t border-line py-8 text-sm leading-5 text-quiet sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-ember" />
          lifecal
        </div>
        <p>
          <a
            href="https://open-meteo.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-edge underline-offset-4 transition-colors hover:text-ink"
          >
            Weather data by Open-Meteo.com
          </a>
          , MET Norway and aviationweather.gov. Privacy-first. No tracking.
        </p>
      </footer>

      <Sheet open={isLarge} title={name} onClose={() => setIsLarge(false)}>
        <div className="mx-auto max-w-[max(260px,min(360px,calc((92dvh-130px)/2.12)))]">
          {phone(1080)}
        </div>
      </Sheet>
      <InstallationModal
        open={modalOpen}
        design={design}
        onDesignChange={chooseDesign}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
}
