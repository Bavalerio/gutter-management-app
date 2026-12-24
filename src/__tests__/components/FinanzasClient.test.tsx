import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { FinanzasClient } from "@/app/(dashboard)/finanzas/FinanzasClient";
import type { Transaction, FinanceFilters } from "@/modules/finance";

// useTranslations is mocked in setup.ts to return the key itself, and
// useRouter/usePathname are mocked there too.

describe("FinanzasClient - TransactionModal save flow", () => {
  const transactions: Transaction[] = [];
  const filters: FinanceFilters = {};

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function openModal() {
    render(<FinanzasClient transactions={transactions} userId="user_test123" filters={filters} />);
    fireEvent.click(screen.getByRole("button", { name: "registrarMovimiento" }));
  }

  it("shows the saving spinner for at least the minimum duration, then closes the modal on success", async () => {
    let resolveFetch!: (value: unknown) => void;
    const pending = new Promise((resolve) => {
      resolveFetch = resolve;
    });
    global.fetch = vi.fn().mockReturnValue(pending);

    openModal();

    // Fill in the required fields.
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "100" } });
    fireEvent.change(screen.getByPlaceholderText("Compra de tornillos…"), {
      target: { value: "Test expense" },
    });

    // Submit the form.
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "registrar" }));
      // Let the click handler's synchronous portion run.
      await Promise.resolve();
    });

    // Spinner/label should be visible immediately, modal still open.
    expect(screen.getByRole("button", { name: "guardando" })).toBeInTheDocument();

    // The underlying request resolves almost instantly...
    await act(async () => {
      resolveFetch({ ok: true, json: async () => ({}) });
      await Promise.resolve();
      await Promise.resolve();
    });

    // ...but the minimum duration hasn't elapsed yet, so it must still be saving.
    expect(screen.getByRole("button", { name: "guardando" })).toBeInTheDocument();

    // Advance past the 500ms minimum duration.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    // The modal closes on success.
    expect(screen.queryByRole("button", { name: "guardando" })).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Compra de tornillos…")).not.toBeInTheDocument();
  });
});
