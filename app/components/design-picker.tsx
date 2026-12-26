"use client";

import type { CalendarDate } from "@/lib/calendar/date";
import { DESIGN_IDS, DESIGNS, type DesignId } from "@/lib/designs";
import { Wallpaper } from "./wallpaper";

export function DesignPicker({
  selected,
  onSelect,
  today,
}: {
  selected: DesignId;
  onSelect: (design: DesignId) => void;
  today: { date: CalendarDate; latitude: number } | null;
}) {
  return (
    <fieldset>
      <legend className="mb-4 text-sm font-medium text-white">
        Choose a design
      </legend>
      <div className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-6">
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
              {today && <Wallpaper design={id} {...today} />}
            </span>
            <span className="mt-3 block text-[13px] text-[#999] transition-colors duration-150 peer-checked:text-white">
              {DESIGNS[id].name}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
