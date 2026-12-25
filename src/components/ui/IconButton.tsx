import type { ButtonHTMLAttributes } from "react";
import { Tooltip, type TooltipSide } from "./Tooltip";

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  side?: TooltipSide;
}

// Every icon-only button goes through this so it always has a tooltip and an accessible name.
export function IconButton({ label, side, type = "button", children, ...props }: IconButtonProps) {
  return (
    <Tooltip label={label} side={side}>
      <button type={type} aria-label={label} {...props}>
        {children}
      </button>
    </Tooltip>
  );
}
