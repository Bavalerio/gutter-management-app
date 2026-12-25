import { describe, it, expect, beforeEach, vi } from "vitest";
import { applyTheme, readPreference, resolveTheme, setPreference, themeInitScript } from "@/lib/theme";

function mockSystem(dark: boolean) {
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches: dark, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

describe("theme", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove("dark");
    mockSystem(false);
  });

  it("resolves system preference from the OS setting", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("light", true)).toBe("light");
  });

  it("defaults to system and ignores invalid stored values", () => {
    expect(readPreference()).toBe("system");
    localStorage.setItem("theme", "purple");
    expect(readPreference()).toBe("system");
  });

  it("persists an explicit choice and toggles the dark class", () => {
    setPreference("dark");
    expect(localStorage.getItem("theme")).toBe("dark");
    expect(document.documentElement).toHaveClass("dark");
    setPreference("light");
    expect(document.documentElement).not.toHaveClass("dark");
  });

  it("clears the stored value for system and follows the OS", () => {
    setPreference("dark");
    mockSystem(true);
    setPreference("system");
    expect(localStorage.getItem("theme")).toBeNull();
    expect(document.documentElement).toHaveClass("dark");
    mockSystem(false);
    applyTheme("system");
    expect(document.documentElement).not.toHaveClass("dark");
  });

  it("init script applies the stored theme before paint", () => {
    localStorage.setItem("theme", "dark");
    new Function(themeInitScript)();
    expect(document.documentElement).toHaveClass("dark");
  });
});
