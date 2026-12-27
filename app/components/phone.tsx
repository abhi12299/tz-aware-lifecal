import { Camera, Flashlight } from "lucide-react";
import type { ReactNode } from "react";
import type { CalendarDate } from "@/lib/calendar/date";

/**
 * An iPhone lock screen around a wallpaper. Sizes are in cqw, so the clock and
 * buttons cover the same part of the picture as they do on a real phone.
 */
export function Phone({
  date,
  time,
  description,
  children,
}: {
  date: CalendarDate | null;
  /** Like "9:41 am". The lock screen leaves off the am. */
  time: string;
  /** What a screen reader says instead of all this. */
  description: string;
  children: ReactNode;
}) {
  const label =
    date &&
    new Intl.DateTimeFormat("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    }).format(Date.UTC(date.year, date.month - 1, date.day));

  return (
    <div role="img" aria-label={description} className="@container">
      <div className="rounded-[15.5cqw] bg-edge p-[1cqw]">
        <div className="rounded-[14.7cqw] bg-black p-[2.4cqw]">
          <div className="@container relative aspect-[1179/2556] overflow-hidden rounded-[13cqw] bg-field">
            {children}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 text-white font-[system-ui]"
            >
              <div className="absolute left-1/2 top-[1.4%] h-[9.2cqw] w-[31cqw] -translate-x-1/2 rounded-full bg-black" />
              <p className="absolute inset-x-0 top-[9.4%] text-center text-[5.6cqw] font-medium leading-none">
                {label}
              </p>
              <p className="absolute inset-x-0 top-[12.6%] text-center text-[25cqw] font-semibold leading-none tracking-tight">
                {time.split(" ")[0]}
              </p>
              {[Flashlight, Camera].map((Icon, i) => (
                <span
                  key={i === 0 ? "flashlight" : "camera"}
                  className={`absolute bottom-[5.8%] flex size-[12.7cqw] items-center justify-center rounded-full bg-black/35 ${i === 0 ? "left-[11.5cqw]" : "right-[11.5cqw]"}`}
                >
                  <Icon className="size-[5.6cqw]" />
                </span>
              ))}
              <span className="absolute bottom-[1%] left-1/2 h-[1.3cqw] w-[36cqw] -translate-x-1/2 rounded-full bg-white/90" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
