import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useSavingAction } from "@/hooks/useSavingAction";

describe("useSavingAction", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("is false before any call", () => {
    const { result } = renderHook(() => useSavingAction());
    expect(result.current.saving).toBe(false);
  });

  it("is true while the async call is in flight and false after it settles", async () => {
    const { result } = renderHook(() => useSavingAction());

    let resolveFn!: () => void;
    const pending = new Promise<void>((resolve) => {
      resolveFn = resolve;
    });

    let runPromise!: Promise<void>;
    act(() => {
      runPromise = result.current.run(() => pending);
    });

    expect(result.current.saving).toBe(true);

    await act(async () => {
      resolveFn();
      await vi.advanceTimersByTimeAsync(500);
      await runPromise;
    });

    expect(result.current.saving).toBe(false);
  });

  it("keeps saving visible for at least the minimum duration when the call resolves fast", async () => {
    const { result } = renderHook(() => useSavingAction({ minDurationMs: 500 }));

    let runPromise!: Promise<void>;
    act(() => {
      // Resolves on the very next microtask - much faster than the minimum.
      runPromise = result.current.run(() => Promise.resolve());
    });

    expect(result.current.saving).toBe(true);

    // Let the fast promise resolve, but saving should still be true because
    // the minimum visible duration has not elapsed yet.
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.saving).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(499);
    });
    expect(result.current.saving).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
      await runPromise;
    });
    expect(result.current.saving).toBe(false);
  });

  it("does not add extra delay when the call is already slower than the minimum duration", async () => {
    const { result } = renderHook(() => useSavingAction({ minDurationMs: 500 }));

    let resolveFn!: () => void;
    const slow = new Promise<void>((resolve) => {
      resolveFn = resolve;
    });

    let runPromise!: Promise<void>;
    act(() => {
      runPromise = result.current.run(() => slow);
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(result.current.saving).toBe(true);

    await act(async () => {
      resolveFn();
      await runPromise;
    });

    expect(result.current.saving).toBe(false);
  });

  it("ends saving and rethrows when the async call fails", async () => {
    const { result } = renderHook(() => useSavingAction({ minDurationMs: 500 }));

    const error = new Error("boom");
    let caught: unknown;

    let runPromise!: Promise<void>;
    act(() => {
      runPromise = result.current.run(() => Promise.reject(error)).catch((e) => {
        caught = e;
      });
    });

    expect(result.current.saving).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
      await runPromise;
    });

    expect(result.current.saving).toBe(false);
    expect(caught).toBe(error);
  });

  it("does not hold a rejecting call to the minimum duration - error feedback is immediate", async () => {
    const { result } = renderHook(() => useSavingAction({ minDurationMs: 500 }));

    const error = new Error("network error");
    let caught: unknown;

    let runPromise!: Promise<void>;
    act(() => {
      runPromise = result.current.run(() => Promise.reject(error)).catch((e) => {
        caught = e;
      });
    });

    expect(result.current.saving).toBe(true);

    // No timers advanced at all - the rejection should settle on its own
    // microtask queue, without waiting out the 500ms minimum duration.
    await act(async () => {
      await runPromise;
    });

    expect(result.current.saving).toBe(false);
    expect(caught).toBe(error);
  });

  it("resolves run() with the value returned by asyncFn on success", async () => {
    const { result } = renderHook(() => useSavingAction({ minDurationMs: 500 }));

    let runPromise!: Promise<string>;
    act(() => {
      runPromise = result.current.run(() => Promise.resolve("ok"));
    });

    let value: string | undefined;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
      value = await runPromise;
    });

    expect(value).toBe("ok");
  });

  it("supports multiple sequential calls without getting stuck", async () => {
    const { result } = renderHook(() => useSavingAction({ minDurationMs: 500 }));

    await act(async () => {
      const p = result.current.run(() => Promise.resolve("first"));
      await vi.advanceTimersByTimeAsync(500);
      await p;
    });
    expect(result.current.saving).toBe(false);

    await act(async () => {
      const p = result.current.run(() => Promise.resolve("second"));
      await vi.advanceTimersByTimeAsync(500);
      await p;
    });
    expect(result.current.saving).toBe(false);
  });

  it("allows overriding the minimum duration per call", async () => {
    const { result } = renderHook(() => useSavingAction({ minDurationMs: 500 }));

    let runPromise!: Promise<void>;
    act(() => {
      runPromise = result.current.run(() => Promise.resolve(), { minDurationMs: 100 });
    });

    expect(result.current.saving).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(99);
    });
    expect(result.current.saving).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
      await runPromise;
    });
    expect(result.current.saving).toBe(false);
  });

  it("does not warn or leak a timer when the component unmounts during the minimum delay", async () => {
    const warnSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { result, unmount } = renderHook(() => useSavingAction({ minDurationMs: 500 }));

    let runPromise!: Promise<void>;
    act(() => {
      runPromise = result.current.run(() => Promise.resolve());
    });

    // Unmount while the fast call is still within its minimum-duration
    // top-up window - the pending setTimeout/setState should not blow up.
    unmount();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
      await runPromise;
    });

    expect(warnSpy).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it("tracks overlapping run() calls independently without cross-contaminating saving state", async () => {
    const { result } = renderHook(() => useSavingAction({ minDurationMs: 500 }));

    let resolveFirst!: () => void;
    const first = new Promise<string>((resolve) => {
      resolveFirst = () => resolve("first");
    });
    let resolveSecond!: () => void;
    const second = new Promise<string>((resolve) => {
      resolveSecond = () => resolve("second");
    });

    let firstPromise!: Promise<string>;
    let secondPromise!: Promise<string>;

    act(() => {
      firstPromise = result.current.run(() => first, { minDurationMs: 0 });
    });
    expect(result.current.saving).toBe(true);

    act(() => {
      secondPromise = result.current.run(() => second, { minDurationMs: 0 });
    });
    expect(result.current.saving).toBe(true);

    // First call settles while the second is still in flight - saving must
    // stay true because the second call hasn't resolved yet.
    await act(async () => {
      resolveFirst();
      await firstPromise;
    });
    expect(result.current.saving).toBe(true);

    // Now the second call settles too - only now should saving flip false.
    let secondValue: string | undefined;
    await act(async () => {
      resolveSecond();
      secondValue = await secondPromise;
    });
    expect(result.current.saving).toBe(false);
    expect(secondValue).toBe("second");
  });
});
