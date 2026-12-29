"use client";

import { Check } from "lucide-react";
import type { SkyData } from "@/lib/astronomy/feeds";
import { DESIGN_IDS, DESIGNS, type DesignId } from "@/lib/designs";
import type { Drawings } from "@/lib/designs/occasion/scene";
import type { Festival } from "@/lib/occasions/occasions";
import type { Terrain } from "@/lib/terrain/terrain";
import type { Forecast } from "@/lib/weather/forecast";
import type { Viewer } from "./use-device";
import { Wallpaper } from "./wallpaper";

/**
 * Six in a row where there is room, and a list beside the preview on a phone.
 * On the narrowest phones only the chosen one is named, above the row.
 */
export function DesignPicker({
  selected,
  onSelect,
  viewer,
  sky,
  forecast,
  terrain,
  festivals,
  drawings,
}: {
  selected: DesignId;
  onSelect: (design: DesignId) => void;
  viewer: Viewer | null;
  sky: SkyData;
  forecast: Forecast | null;
  terrain: Terrain | null;
  festivals: Festival[] | null;
  drawings: Drawings | undefined;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-3 text-base leading-[22px] font-medium min-[360px]:max-[759px]:sr-only">
        Design
        <span className="text-soft min-[360px]:hidden">
          : {DESIGNS[selected].name}
        </span>
      </legend>
      <div className="grid grid-cols-6 gap-2 min-[360px]:grid-cols-1 min-[360px]:gap-1 min-[760px]:max-w-[540px] min-[760px]:grid-cols-6 min-[760px]:gap-3">
        {DESIGN_IDS.map((id) => (
          <label
            key={id}
            className="group relative cursor-pointer transition-transform duration-150 ease-out active:scale-[0.98] min-[360px]:max-[759px]:flex min-[360px]:max-[759px]:min-h-[60px] min-[360px]:max-[759px]:items-center min-[360px]:max-[759px]:gap-2.5 min-[760px]:text-center"
          >
            <input
              type="radio"
              name="design"
              value={id}
              checked={selected === id}
              onChange={() => onSelect(id)}
              className="peer sr-only"
            />
            <span className="relative block aspect-[1179/2556] overflow-hidden rounded-lg bg-field outline-2 outline-offset-2 outline-transparent transition-[outline-color] duration-150 group-hover:outline-line peer-checked:outline-ink peer-focus-visible:outline-ember peer-focus-visible:outline-offset-4 min-[360px]:max-[759px]:aspect-square min-[360px]:max-[759px]:w-[52px] min-[360px]:max-[759px]:shrink-0 min-[760px]:rounded-xl">
              {viewer && (
                <span className="block aspect-[1179/2556] w-full min-[360px]:max-[759px]:absolute min-[360px]:max-[759px]:-top-[92%]">
                  <Wallpaper
                    design={id}
                    viewer={viewer}
                    sky={sky}
                    forecast={forecast}
                    terrain={terrain}
                    festivals={festivals}
                    drawings={drawings}
                    width={240}
                  />
                </span>
              )}
              {selected === id && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 flex size-4 items-center justify-center rounded-full bg-ink text-canvas min-[360px]:max-[759px]:top-1 min-[360px]:max-[759px]:right-1"
                >
                  <Check className="size-3" strokeWidth={3} />
                </span>
              )}
            </span>
            <span className="min-w-0 text-[13px] leading-[18px] text-soft transition-colors duration-150 peer-checked:font-medium peer-checked:text-ink max-[359px]:sr-only min-[360px]:max-[759px]:text-[15px] min-[760px]:mt-3 min-[760px]:block">
              {DESIGNS[id].name}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
