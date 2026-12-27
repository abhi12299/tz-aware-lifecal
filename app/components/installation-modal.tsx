"use client";

import { Check, ChevronDown, Copy, Download, X } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { PHONE_MODELS } from "@/lib/calendar/constants";
import { DESIGN_IDS, DESIGNS, type DesignId } from "@/lib/designs";

const BASE_URL =
  typeof window !== "undefined"
    ? window.location.origin
    : "https://tz-aware-lifecal.vercel.app";

function Name({ children }: { children: string }) {
  return <span className="font-medium text-white">{children}</span>;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="text-sm text-[#999] leading-relaxed">
      <h3 className="mb-2 text-base font-semibold text-white">{title}</h3>
      {children}
    </section>
  );
}

function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group border-t border-white/10 pt-5">
      <summary className="flex cursor-pointer list-none items-center justify-between text-sm text-[#999] transition-colors hover:text-white [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="h-4 w-4 transition-transform duration-200 ease-out group-open:rotate-180" />
      </summary>
      {children}
    </details>
  );
}

function Problem({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <dt className="font-medium text-white">{title}</dt>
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
  const [copied, setCopied] = useState(false);

  const model =
    PHONE_MODELS.find((m) => m.value === selectedModel) ?? PHONE_MODELS[0];
  const isLive = design === "live";
  const wallpaperUrl = `${BASE_URL}/api/days?design=${design}&height=${model.height}&width=${model.width}`;

  const handleCopy = useCallback(async () => {
    await navigator.clipboard.writeText(wallpaperUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [wallpaperUrl]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        className="absolute inset-0 bg-black/70 modal-backdrop"
        onClick={onClose}
      />

      <div className="relative w-full max-w-lg max-h-[90vh] bg-[#0e0e11] border border-white/8 sm:rounded-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-4 shrink-0">
          <h2 className="text-xl font-semibold text-white tracking-tight">
            Set up your wallpaper
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-white/40 hover:text-white hover:bg-white/6 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="overflow-y-auto modal-scroll px-6 pb-6 space-y-5 flex-1 min-h-0">
          <div>
            <label
              htmlFor="wallpaper-design"
              className="block text-xs font-medium text-[#666] uppercase tracking-wider mb-2"
            >
              Design
            </label>
            <div className="relative">
              <select
                id="wallpaper-design"
                value={design}
                onChange={(e) => onDesignChange(e.target.value as DesignId)}
                className="w-full bg-[#111114] border border-white/10 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-white/20 cursor-pointer pr-10"
              >
                {DESIGN_IDS.map((id) => (
                  <option key={id} value={id}>
                    {DESIGNS[id].name}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40 pointer-events-none" />
            </div>
          </div>
          <div>
            <a
              href={`/shortcuts/${encodeURIComponent(DESIGNS[design].name)}.shortcut`}
              download={`${DESIGNS[design].name}.shortcut`}
              className="flex h-12 items-center justify-center gap-2 rounded-lg bg-white text-sm font-semibold text-black transition-transform duration-150 ease-out active:scale-[0.98]"
            >
              <Download className="h-4 w-4" />
              Add to iPhone
            </a>
            <p className="mt-3 text-sm text-[#888] leading-relaxed">
              Open this page in Safari on your iPhone. Needs iOS 27.2 or later,
              which you can check in Settings, General, About.
            </p>
          </div>

          <Section title="Before you start">
            <ul className="list-disc space-y-2 pl-5 marker:text-white/50">
              <li>
                You need a lock screen made from a photo, because this replaces
                its picture. To make one, open Settings, then{" "}
                <Name>Wallpaper</Name>, <Name>Add New Wallpaper</Name>,{" "}
                <Name>Photos</Name>. Pick any photo, then tap <Name>Add</Name>{" "}
                and <Name>Set as Wallpaper Pair</Name>.
              </li>
              <li>
                If you already have a lifecal automation, switch it off first.
                Otherwise the two keep replacing each other.
              </li>
            </ul>
          </Section>

          <Section title="Set it up">
            <ol className="list-decimal space-y-3 pl-5 marker:text-white/50">
              <li>
                Tap <Name>Add to iPhone</Name> above, then <Name>Download</Name>
                . Open the file from Safari&apos;s downloads, or from Downloads
                in the Files app.
              </li>
              <li>
                Tap <Name>Add Shortcut</Name>. When it asks which wallpaper to
                update, pick the one made from a photo.
              </li>
              <li>
                In the Shortcuts app, tap the new shortcut to run it once. Allow
                what it asks for
                {isLive ? ", including your location" : ""}. Choose{" "}
                <Name>Always Allow</Name> wherever you can, because{" "}
                <Name>Allow Once</Name> only covers that one run. Your lock
                screen should change within about ten seconds.
              </li>
              <li>
                Now switch on the schedule, which iOS always adds switched off.
                Touch and hold the shortcut and tap <Name>Edit</Name>. If{" "}
                <Name>Describe a change</Name> opens, tap <Name>Edit</Name>{" "}
                again at the top right.{" "}
                {isLive
                  ? "Every hour of the day is listed at the top. Tap the arrow beside each one you want"
                  : "Tap the arrow beside the time at the top"}
                , then switch on <Name>Automation</Name>.
              </li>
              <li>
                Still in the editor, tap the info button, then{" "}
                <Name>Privacy</Name>, and switch on{" "}
                <Name>Allow Running When Locked</Name>. Go back to save.
              </li>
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
            <dl className="mt-5 space-y-5 text-sm text-[#999] leading-relaxed">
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
                <Name>Allow Running When Locked</Name> are both on. Then run it
                by hand once more and choose <Name>Always Allow</Name> if it
                asks anything.
              </Problem>
              {isLive && (
                <>
                  <Problem title="I do not want to switch on so many times">
                    iOS has no hourly repeat, so each hour is its own time.
                    Instead, edit the shortcut, tap <Name>Automation</Name>,
                    then <Name>App</Name>. Choose an app you use a lot and{" "}
                    <Name>Is Closed</Name>. The sky then updates each time you
                    leave that app.
                  </Problem>
                  <Problem title="It stops at the location step">
                    Edit the shortcut and delete{" "}
                    <Name>Get Current Location</Name>. The sky then uses a rough
                    location from your internet connection.
                  </Problem>
                </>
              )}
              <Problem title="I want a different design">
                Choose it above and add its shortcut the same way, then delete
                the old one.
              </Problem>
            </dl>
          </Fold>

          <Fold title="What the shortcut sends">
            <p className="mt-5 text-sm text-[#999] leading-relaxed">
              {isLive
                ? "Your screen size, timezone and location, to draw the sky above you. It asks your phone for a location to within about 3 km. To look up the weather and the land around you, the site passes your area, rounded to about 10 km, to Open-Meteo, and nothing else about you."
                : "Your screen size and timezone. It does not ask for your location."}{" "}
              They are part of the link it opens, so they may appear in the logs
              of the company that hosts this site. The site does not store them
              anywhere else.
            </p>
          </Fold>

          <Fold title="Set it up by hand, for older iOS versions">
            <div className="mt-6 space-y-5">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-white text-black flex items-center justify-center font-bold text-sm shrink-0 rounded">
                    1
                  </div>
                  <h3 className="text-lg font-semibold text-white">
                    Choose your iPhone
                  </h3>
                </div>
                <div className="ml-11">
                  <div>
                    <label
                      htmlFor="iphone-model"
                      className="block text-xs font-medium text-[#666] uppercase tracking-wider mb-2"
                    >
                      iPhone Model
                    </label>
                    <div className="relative">
                      <select
                        id="iphone-model"
                        value={selectedModel}
                        onChange={(e) => setSelectedModel(e.target.value)}
                        className="w-full bg-[#111114] border border-white/10 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-white/20 cursor-pointer pr-10"
                      >
                        {PHONE_MODELS.map((m) => (
                          <option key={m.value} value={m.value}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40 pointer-events-none" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Step 2 */}
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-white text-black flex items-center justify-center font-bold text-sm shrink-0 rounded">
                    2
                  </div>
                  <h3 className="text-lg font-semibold text-white">
                    Create Automation
                  </h3>
                </div>
                <div className="ml-11 bg-[#111114] border border-white/10 rounded-lg p-4 space-y-2">
                  <p className="text-sm text-white leading-relaxed">
                    Open{" "}
                    <span className="font-medium text-white">Shortcuts</span>{" "}
                    app <span className="text-[#888]">&rarr;</span> Go to{" "}
                    <span className="font-medium text-white">Automation</span>{" "}
                    tab <span className="text-[#888]">&rarr;</span>{" "}
                    <span className="font-medium text-white">
                      New Automation
                    </span>
                  </p>
                  <p className="text-sm text-white leading-relaxed">
                    <span className="text-[#888]">&rarr;</span>{" "}
                    <span className="font-medium text-white">Time of Day</span>{" "}
                    <span className="text-[#888]">&rarr;</span>{" "}
                    <span className="font-medium text-white">12:01 AM</span>{" "}
                    <span className="text-[#888]">&rarr;</span> Repeat{" "}
                    <span className="font-medium text-white">
                      &quot;Daily&quot;
                    </span>
                  </p>
                  <p className="text-sm text-white leading-relaxed">
                    <span className="text-[#888]">&rarr;</span> Select{" "}
                    <span className="font-medium text-white">
                      &quot;Run Immediately&quot;
                    </span>{" "}
                    <span className="text-[#888]">&rarr;</span>{" "}
                    <span className="font-medium text-white">
                      &quot;Create New Shortcut&quot;
                    </span>
                  </p>
                  {isLive && (
                    <p className="border-t border-white/10 pt-3 text-sm text-[#999] leading-relaxed">
                      Live sky is worth updating through the day. To do that,
                      add an App automation that runs this shortcut each time
                      you close an app you use a lot.
                    </p>
                  )}
                </div>
              </div>

              {/* Step 3 */}
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-white text-black flex items-center justify-center font-bold text-sm shrink-0 rounded">
                    3
                  </div>
                  <h3 className="text-lg font-semibold text-white">
                    Create Shortcut
                  </h3>
                </div>
                <div className="ml-11 bg-[#111114] border border-white/10 rounded-lg p-4 space-y-4">
                  <p className="text-xs font-semibold text-[#666] uppercase tracking-wider">
                    Add these actions:
                  </p>

                  <div className="space-y-3">
                    {isLive && (
                      <div className="flex gap-2">
                        <span className="text-white/50 text-sm tabular-nums">
                          3.1
                        </span>
                        <p className="text-sm text-white">
                          <span className="font-medium">
                            &quot;Get Current Location&quot;
                          </span>
                          <span className="text-[#888]">
                            {" "}
                            &rarr; set the precision to the nearest 3
                            kilometres, which is plenty for the sky
                          </span>
                        </p>
                      </div>
                    )}

                    {/* Fetch the picture */}
                    <div className="flex gap-2 min-w-0">
                      <span className="text-white/50 text-sm shrink-0 tabular-nums">
                        {isLive ? "3.2" : "3.1"}
                      </span>
                      <div className="text-sm text-white min-w-0 flex-1">
                        <p>
                          <span className="font-medium">
                            &quot;Get Contents of URL&quot;
                          </span>
                          <span className="text-[#888]">
                            {" "}
                            &rarr; paste the following URL there:
                          </span>
                        </p>
                        <div className="flex gap-2 mt-2 min-w-0">
                          <div className="flex-1 min-w-0 bg-[#0A0A0D] border border-white/10 rounded px-3 py-2 text-xs font-mono truncate text-[#888] select-all overflow-hidden">
                            {wallpaperUrl}
                          </div>
                          <button
                            type="button"
                            aria-label="Copy link"
                            onClick={handleCopy}
                            className="shrink-0 h-[34px] w-[34px] flex items-center justify-center border border-white/10 rounded bg-transparent hover:bg-white hover:text-black text-white/60 transition-all"
                          >
                            {copied ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                        {isLive && (
                          <p className="mt-2 text-sm text-[#888] leading-relaxed">
                            At the end of the link type{" "}
                            <span className="font-mono text-white">
                              &amp;lat=
                            </span>{" "}
                            and insert Current Location, then tap it and pick
                            Latitude. Do the same with{" "}
                            <span className="font-mono text-white">
                              &amp;lon=
                            </span>{" "}
                            and Longitude. Without this, the sky uses a rough
                            location from your internet connection.
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Set it */}
                    <div className="flex gap-2">
                      <span className="text-white/50 text-sm tabular-nums">
                        {isLive ? "3.3" : "3.2"}
                      </span>
                      <p className="text-sm text-white">
                        <span className="font-medium">
                          &quot;Set Wallpaper Photo&quot;
                        </span>
                        <span className="text-[#888]">
                          {" "}
                          &rarr; choose &quot;Lock Screen&quot;
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Important note */}
                  <div className="bg-[#1A1508] border border-[#3D3000] rounded p-3 -mx-4 -mb-4 rounded-t-none">
                    <p className="text-sm text-[#C4A000]">
                      <strong>Important:</strong> In &quot;Set Wallpaper
                      Photo&quot;, tap the arrow (&rarr;) to show options &rarr;
                      disable both <strong>&quot;Crop to Subject&quot;</strong>{" "}
                      and <strong>&quot;Show Preview&quot;</strong>
                    </p>
                    <p className="text-xs text-[#8B7500] mt-1">
                      This prevents iOS from cropping and asking for
                      confirmation each time
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </Fold>
        </div>
      </div>
    </div>
  );
}
