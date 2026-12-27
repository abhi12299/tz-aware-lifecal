"use client";

import type { SkyData } from "@/lib/astronomy/feeds";
import { DESIGN_IDS, DESIGNS, type DesignId } from "@/lib/designs";
import type { Terrain } from "@/lib/terrain/terrain";
import type { Forecast } from "@/lib/weather/forecast";
import type { Viewer } from "./use-device";
import { Wallpaper } from "./wallpaper";

export function DesignPicker({
  selected,
  onSelect,
  viewer,
  sky,
  forecast,
  terrain,
}: {
  selected: DesignId;
  onSelect: (design: DesignId) => void;
  viewer: Viewer | null;
  sky: SkyData;
  forecast: Forecast | null;
  terrain: Terrain | null;
}) {
  return (
    <fieldset>
      <legend className="mb-4 text-sm font-medium text-white">
        Choose a design
      </legend>
      <div className="grid grid-cols-5 gap-x-2 sm:max-w-md sm:gap-x-4">
        {DESIGN_IDS.map((id) => (
          <label
            key={id}
            className="group cursor-pointer text-center transition-transform duration-150 ease-out active:scale-[0.97]"
          >
            <input
              type="radio"
              name="design"
              value={id}
              checked={selected === id}
              onChange={() => onSelect(id)}
              className="peer sr-only"
            />
            <span className="block overflow-hidden rounded-xl bg-white/5 outline-2 outline-offset-3 outline-transparent transition-[outline-color] duration-150 aspect-[1179/2556] group-hover:outline-white/25 peer-checked:outline-white peer-focus-visible:outline-[#FF6B35]">
              {viewer && (
                <Wallpaper
                  design={id}
                  viewer={viewer}
                  sky={sky}
                  forecast={forecast}
                  terrain={terrain}
                />
              )}
            </span>
            <span className="mt-3 block text-xs text-[#999] sm:text-[13px] transition-colors duration-150 peer-checked:text-white">
              {DESIGNS[id].name}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
