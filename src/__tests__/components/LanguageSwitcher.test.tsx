import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";

// useLocale is mocked in setup.ts to return "es"
// useRouter is mocked in setup.ts

describe("LanguageSwitcher", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn().mockResolvedValue({ ok: true });
  });

  it("renders EN label when locale is es", () => {
    render(<LanguageSwitcher />);
    expect(screen.getByRole("button")).toHaveTextContent("EN");
  });

  it("calls POST /api/locale with 'en' when clicked from es", async () => {
    render(<LanguageSwitcher />);
    fireEvent.click(screen.getByRole("button"));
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

  it("has descriptive title attribute", () => {
    render(<LanguageSwitcher />);
    const btn = screen.getByRole("button");
    expect(btn).toHaveAttribute("title");
  });
});
