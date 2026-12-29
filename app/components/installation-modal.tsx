"use client";

import { Check, ChevronDown, Copy, Download } from "lucide-react";
import { type ReactNode, useCallback, useRef, useState } from "react";
import { PHONE_MODELS } from "@/lib/calendar/constants";
import { DESIGN_IDS, DESIGNS, type DesignId, isHourly } from "@/lib/designs";
import { Sheet } from "./sheet";

const BASE_URL =
  typeof window !== "undefined"
    ? window.location.origin
    : "https://tz-aware-lifecal.vercel.app";

function Name({ children }: { children: string }) {
  return <span className="font-medium text-ink">{children}</span>;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="text-base leading-6 text-soft">
      <h3 className="mb-2 text-[17px] leading-6 font-semibold text-ink">
        {title}
      </h3>
      {children}
    </section>
  );
}

/** One step, opening with what it is about. */
function Step({ lead, children }: { lead: string; children: ReactNode }) {
  return (
    <li className="pl-1">
      <p className="font-semibold text-ink">{lead}</p>
      {children}
    </li>
  );
}

function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group border-t border-line">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 text-base text-soft transition-colors hover:text-ink [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="size-4 shrink-0 transition-transform duration-200 ease-out group-open:rotate-180" />
      </summary>
      <div className="pt-2 pb-5">{children}</div>
    </details>
  );
}

function Select({
  id,
  label,
  value,
  onChange,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm leading-5 text-soft">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="min-h-12 w-full cursor-pointer appearance-none rounded-[10px] border border-edge bg-field pr-10 pl-4 text-base text-ink"
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-soft" />
      </div>
    </div>
  );
}

/** One numbered part of setting it up by hand. */
function Part({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <div>
      <h4 className="mb-3 flex items-center gap-3 text-[17px] leading-6 font-semibold text-ink">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-ink text-sm font-bold text-canvas">
          {number}
        </span>
        {title}
      </h4>
      <div className="min-[480px]:ml-10">{children}</div>
    </div>
  );
}

function Problem({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <dt className="font-medium text-ink">{title}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}

export function InstallationModal({
  open,
  design,
  onDesignChange,
  onClose,
}: {
  open: boolean;
  design: DesignId;
  onDesignChange: (design: DesignId) => void;
  onClose: () => void;
}) {
  const [selectedModel, setSelectedModel] = useState("iphone_15");
  const [copy, setCopy] = useState<"done" | "failed" | null>(null);
  const byHand = useRef<HTMLDivElement>(null);

  const model =
    PHONE_MODELS.find((m) => m.value === selectedModel) ?? PHONE_MODELS[0];
  const isLive = isHourly(design);
  const wallpaperUrl = `${BASE_URL}/api/days?design=${design}&height=${model.height}&width=${model.width}`;

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(wallpaperUrl);
      setCopy("done");
    } catch {
      setCopy("failed");
    }
    setTimeout(() => setCopy(null), 4000);
  }, [wallpaperUrl]);

  const showByHand = () => {
    byHand.current?.querySelector("details")?.setAttribute("open", "");
    byHand.current?.scrollIntoView({ block: "start" });
    byHand.current?.querySelector("summary")?.focus();
  };

  return (
    <Sheet open={open} title="Set up your wallpaper" onClose={onClose}>
      <div className="space-y-6">
        <Select
          id="wallpaper-design"
          label="Design"
          value={design}
          onChange={(value) => onDesignChange(value as DesignId)}
        >
          {DESIGN_IDS.map((id) => (
            <option key={id} value={id}>
              {DESIGNS[id].name}
            </option>
          ))}
        </Select>

        <Section title="Before you start">
          <ul className="list-disc space-y-2 pl-5 marker:text-edge">
            <li>
              Open this page in Safari on your iPhone. It needs iOS 27.2 or
              later, which you can check in Settings, General, About.{" "}
              <button
                type="button"
                onClick={showByHand}
                className="text-ink underline decoration-edge underline-offset-4"
              >
                On an older version, set it up by hand.
              </button>
            </li>
            <li>
              You need a lock screen made from a photo, because this replaces
              its picture. To make one, open Settings, then{" "}
              <Name>Wallpaper</Name>, <Name>Add New Wallpaper</Name>,{" "}
              <Name>Photos</Name>. Pick any photo, then tap <Name>Add</Name> and{" "}
              <Name>Set as Wallpaper Pair</Name>.
            </li>
            <li>
              If you already have a lifecal automation, switch it off first.
              Otherwise the two keep replacing each other.
            </li>
          </ul>
        </Section>

        <a
          href={`/shortcuts/${encodeURIComponent(DESIGNS[design].name)}.shortcut`}
          download={`${DESIGNS[design].name}.shortcut`}
          className="flex min-h-12 items-center justify-center gap-2 rounded-[10px] bg-ink text-base font-semibold text-[#101116] transition-transform duration-150 ease-out active:scale-[0.98]"
        >
          <Download className="size-4" />
          Add to iPhone
        </a>

        <Section title="Set it up">
          <ol className="list-decimal space-y-4 pl-6 marker:font-semibold marker:text-ink">
            <Step lead="Download">
              <p>
                Tap <Name>Add to iPhone</Name> above, then <Name>Download</Name>
                . Open the file from Safari&apos;s downloads, or from Downloads
                in the Files app.
              </p>
            </Step>
            <Step lead="Add the Shortcut">
              <p>
                Tap <Name>Add Shortcut</Name>. When it asks which wallpaper to
                update, pick the one made from a photo.
              </p>
            </Step>
            <Step lead="Run it once">
              <p>
                In the Shortcuts app, tap the new shortcut to run it once. Allow
                what it asks for{isLive ? ", including your location" : ""}.
                Choose <Name>Always Allow</Name> wherever you can, because{" "}
                <Name>Allow Once</Name> only covers that one run. Your lock
                screen should change within about ten seconds.
              </p>
            </Step>
            <Step lead="Switch on the schedule">
              <p>
                iOS always adds it switched off. Touch and hold the shortcut and
                tap <Name>Edit</Name>. If <Name>Describe a change</Name> opens,
                tap <Name>Edit</Name> again at the top right.
              </p>
              <p className="mt-2">
                {isLive
                  ? "Every hour of the day is listed at the top. Tap the arrow beside each one you want"
                  : "Tap the arrow beside the time at the top"}
                , then switch on <Name>Automation</Name>.
              </p>
            </Step>
            <Step lead="Let it run while locked">
              <p>
                Still in the editor, tap the info button, then{" "}
                <Name>Privacy</Name>, and switch on{" "}
                <Name>Allow Running When Locked</Name>. Go back to save.
              </p>
            </Step>
          </ol>
        </Section>

        <Section title="Check that it works">
          <p>
            {isLive
              ? "Beside one of the times you switched on, switch on Notify as well. Your phone then tells you when it runs, at one minute past the hour."
              : "Look at your lock screen tomorrow morning. It runs one minute after midnight, so it should show the new day."}
          </p>
        </Section>

        <Fold title="If something goes wrong">
          <dl className="space-y-5 text-base leading-6 text-soft">
            <Problem title="The file will not open, or the time says it needs a newer version">
              Update to iOS 27.2 or later, then download it again. On an older
              version, use the steps for setting it up by hand.
            </Problem>
            <Problem title="“Photos cannot be set on the selected wallpaper”">
              The wallpaper you picked is not made from a photo. Edit the
              shortcut, tap <Name>Wallpaper</Name> in the last step and choose
              one that is.
            </Problem>
            <Problem title="It works when I tap it, but not by itself">
              Check that <Name>Automation</Name> and{" "}
              <Name>Allow Running When Locked</Name> are both on. Then run it by
              hand once more and choose <Name>Always Allow</Name> if it asks
              anything.
            </Problem>
            {isLive && (
              <>
                <Problem title="I do not want to switch on so many times">
                  iOS has no hourly repeat, so each hour is its own time.
                  Instead, edit the shortcut, tap <Name>Automation</Name>, then{" "}
                  <Name>App</Name>. Choose an app you use a lot and{" "}
                  <Name>Is Closed</Name>. The sky then updates each time you
                  leave that app.
                </Problem>
                <Problem title="It stops at the location step">
                  Edit the shortcut and delete <Name>Get Current Location</Name>
                  . The sky then uses a rough location from your internet
                  connection.
                </Problem>
              </>
            )}
            <Problem title="I want a different design">
              Choose it above and add its shortcut the same way, then delete the
              old one.
            </Problem>
          </dl>
        </Fold>

        <Fold title="What the shortcut sends">
          <p className="text-base leading-6 text-soft">
            {isLive
              ? "Your screen size, timezone and location, to draw the sky above you. It asks your phone for a location to within about 3 km. To look up the weather and the land around you, the site passes your area, rounded to about 10 km, to Open-Meteo and NASA, or to MET Norway if the weather is down, and nothing else about you."
              : "Your screen size and timezone. It does not ask for your location."}{" "}
            They are part of the link it opens, so they may appear in the logs
            of the company that hosts this site. The site does not store them
            anywhere else.
          </p>
        </Fold>

        <div ref={byHand}>
          <Fold title="Set it up by hand, for older iOS versions">
            <div className="space-y-6 text-base leading-6 text-soft">
              <Part number={1} title="Choose your iPhone">
                <Select
                  id="iphone-model"
                  label="iPhone model"
                  value={selectedModel}
                  onChange={setSelectedModel}
                >
                  {PHONE_MODELS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </Select>
              </Part>

              <Part number={2} title="Create the automation">
                <ol className="list-disc space-y-2 pl-5 marker:text-edge">
                  <li>
                    Open the <Name>Shortcuts</Name> app and go to the{" "}
                    <Name>Automation</Name> tab, then{" "}
                    <Name>New Automation</Name>.
                  </li>
                  <li>
                    Choose <Name>Time of Day</Name>, <Name>12:01 AM</Name>, and
                    repeat <Name>Daily</Name>.
                  </li>
                  <li>
                    Select <Name>Run Immediately</Name>, then{" "}
                    <Name>Create New Shortcut</Name>.
                  </li>
                </ol>
                {isLive && (
                  <p className="mt-3">
                    This design is worth updating through the day. To do that,
                    add an App automation that runs this shortcut each time you
                    close an app you use a lot.
                  </p>
                )}
              </Part>

              <Part number={3} title="Create the shortcut">
                <p>Add these actions, in this order:</p>
                <ol className="mt-3 list-decimal space-y-4 pl-6 marker:text-ink">
                  {isLive && (
                    <li>
                      <Name>Get Current Location</Name>. Set the precision to
                      the nearest 3 kilometres, which is plenty for the sky.
                    </li>
                  )}
                  <li>
                    <Name>Get Contents of URL</Name>. Paste this link there:
                    <div className="mt-2 flex gap-2">
                      <div className="flex min-h-11 min-w-0 flex-1 items-center rounded-[10px] border border-edge bg-field px-3 font-mono text-xs text-soft">
                        <span
                          className={`select-all ${copy === "failed" ? "break-all py-2" : "truncate"}`}
                        >
                          {wallpaperUrl}
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label="Copy link"
                        onClick={handleCopy}
                        className="flex size-11 shrink-0 items-center justify-center rounded-[10px] border border-edge text-ink transition-colors hover:bg-field"
                      >
                        {copy === "done" ? (
                          <Check className="size-4" />
                        ) : (
                          <Copy className="size-4" />
                        )}
                      </button>
                    </div>
                    <p role="status" className="mt-1 text-sm leading-5">
                      {copy === "done" && "Copied."}
                      {copy === "failed" &&
                        "It could not be copied. Select the link above and copy it by hand."}
                    </p>
                    {isLive && (
                      <p className="mt-2">
                        At the end of the link type{" "}
                        <span className="font-mono text-ink">&amp;lat=</span>{" "}
                        and insert Current Location, then tap it and pick
                        Latitude. Do the same with{" "}
                        <span className="font-mono text-ink">&amp;lon=</span>{" "}
                        and Longitude. Without this, the sky uses a rough
                        location from your internet connection.
                      </p>
                    )}
                  </li>
                  <li>
                    <Name>Set Wallpaper Photo</Name>. Choose{" "}
                    <Name>Lock Screen</Name>.
                  </li>
                </ol>
                <p className="mt-4 rounded-[10px] border border-caution/40 bg-caution/10 p-3 text-caution">
                  <strong className="font-semibold">Important:</strong> in Set
                  Wallpaper Photo, tap the arrow to show its options, then
                  switch off both{" "}
                  <strong className="font-semibold">Crop to Subject</strong> and{" "}
                  <strong className="font-semibold">Show Preview</strong>.
                  Otherwise iOS crops the picture and asks you to confirm it
                  each time.
                </p>
              </Part>
            </div>
          </Fold>
        </div>
      </div>
    </Sheet>
  );
}
