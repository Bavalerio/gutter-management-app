import type { ReactNode } from "react";

export type TooltipSide = "left" | "bottom" | "top";

const SIDE_CLASS: Record<TooltipSide, string> = {
  left: "right-full top-1/2 -translate-y-1/2 mr-1.5",
  bottom: "top-full left-1/2 -translate-x-1/2 mt-1.5",
  top: "bottom-full left-1/2 -translate-x-1/2 mb-1.5",
};

// CSS-only tooltip shown on hover and keyboard focus (native `title` is slow and hidden on touch).
export function Tooltip({ label, side = "left", children }: { label: string; side?: TooltipSide; children: ReactNode }) {
  return (
    <span className="relative inline-flex group">
      {children}
      <span
        role="tooltip"
        className={`pointer-events-none absolute ${SIDE_CLASS[side]} w-max max-w-[16rem] rounded-md bg-gray-900 px-2 py-1 text-xs font-medium text-gray-50 opacity-0 shadow-lg transition-opacity duration-100 group-hover:opacity-100 group-focus-within:opacity-100 z-[70]`}
      >
        {label}
      </span>
    </span>
  );
}
