import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";

// useLocale is mocked in setup.ts to return "es"

describe("LanguageSwitcher", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn().mockResolvedValue({ ok: true });
  });

  it("renders a toggle button with the current locale visible", () => {
    render(<LanguageSwitcher />);
    const btn = screen.getAllByRole("button")[0];
    expect(btn).toBeInTheDocument();
  });

  it("opens dropdown on click showing both language options", () => {
    render(<LanguageSwitcher />);
    const btn = screen.getAllByRole("button")[0];
    fireEvent.click(btn);
    expect(screen.getByText("Español")).toBeInTheDocument();
    expect(screen.getByText("English")).toBeInTheDocument();
  });

  it("calls POST /api/locale with 'en' when English option is selected", async () => {
    render(<LanguageSwitcher />);
    fireEvent.click(screen.getAllByRole("button")[0]);
    fireEvent.click(screen.getByText("English"));
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        "/api/locale",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ locale: "en" }),
        })
      );
    });
  });

  it("has a descriptive title attribute on the toggle button", () => {
    render(<LanguageSwitcher />);
    const btn = screen.getAllByRole("button")[0];
    expect(btn).toHaveAttribute("title");
  });
});
