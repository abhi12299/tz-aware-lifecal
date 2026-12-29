"use client";

import { X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef } from "react";

/**
 * A window over the page. The browser's own dialog keeps Tab inside it, closes
 * it on Escape and gives the focus back to whatever opened it.
 */
export function Sheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const element = dialog.current;
    element?.showModal();
    heading.current?.focus();
    // The browser remembers how far down it was when it closed.
    element?.scrollTo(0, 0);
    document.body.style.overflow = "hidden";
    return () => {
      element?.close();
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the click only closes it from outside, and Escape does the same
    <dialog
      ref={dialog}
      aria-labelledby={id}
      className="sheet"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        // Its own scrollbar is part of it, so only a click past its edges counts.
        const { left, right, top, bottom } =
          event.currentTarget.getBoundingClientRect();
        const { clientX: x, clientY: y } = event;
        if (x < left || x > right || y < top || y > bottom) onClose();
      }}
    >
      {open && (
        <>
          <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-line bg-sheet py-2 pr-2 pl-4 sm:pl-6">
            <h2
              ref={heading}
              id={id}
              tabIndex={-1}
              className="text-[22px] leading-7 font-semibold tracking-tight outline-none"
            >
              {title}
            </h2>
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="flex size-11 shrink-0 items-center justify-center rounded-[10px] text-soft transition-colors hover:bg-field hover:text-ink"
            >
              <X className="size-5" />
            </button>
          </div>
          <div className="px-4 pt-5 pb-[max(24px,env(safe-area-inset-bottom))] sm:px-6">
            {children}
          </div>
        </>
      )}
    </dialog>
  );
}
