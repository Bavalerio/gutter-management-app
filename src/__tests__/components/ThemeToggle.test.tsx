import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

describe("ThemeToggle", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove("dark");
    window.matchMedia = vi.fn().mockImplementation(() => ({
      matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;
  });

  it("switches theme and reflects the active option", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);

    expect(screen.getByRole("button", { name: "sistema" })).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: "oscuro" }));
    expect(document.documentElement).toHaveClass("dark");
    expect(screen.getByRole("button", { name: "oscuro" })).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: "claro" }));
    expect(document.documentElement).not.toHaveClass("dark");
    expect(localStorage.getItem("theme")).toBe("light");
  });
});
