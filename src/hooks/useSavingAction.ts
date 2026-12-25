import { useCallback, useEffect, useRef, useState } from "react";

const DEFAULT_MIN_DURATION_MS = 500;

export interface UseSavingActionOptions {
  /**
   * Minimum amount of time (ms) the `saving` flag stays true, even if the
   * underlying async call resolves faster. Prevents the saving feedback
   * (spinner/label) from flashing by unnoticed on fast requests.
   * Defaults to 500ms.
   */
  minDurationMs?: number;
}

export interface RunOptions {
  /** Overrides the hook's default minimum duration for this call only. */
  minDurationMs?: number;
}

export interface UseSavingActionResult {
  /** True while any async action triggered via `run` is in flight (or still within the minimum visible duration). */
  saving: boolean;
  /**
   * Runs `asyncFn`. On success, keeps `saving` true for at least the
   * configured minimum duration before resolving, so fast requests don't
   * flash by unnoticed. On failure, ends `saving` and rethrows immediately
   * — error feedback is never artificially delayed. Resolves/rejects with
   * whatever `asyncFn` resolved/rejected with, so callers can keep doing
   * their own success/error handling (toast, close modal, etc.).
   */
  run: <T>(asyncFn: () => Promise<T>, options?: RunOptions) => Promise<T>;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Encapsulates the "saving" UX pattern used across save buttons in the app:
 * disable + show a spinner while a request is in flight, and keep that
 * visible for a minimum duration so fast requests don't flash by unnoticed.
 *
 * Supports overlapping calls on the same hook instance: `saving` stays true
 * as long as at least one `run()` call is still in flight.
 */
export function useSavingAction(options?: UseSavingActionOptions): UseSavingActionResult {
  const [saving, setSaving] = useState(false);
  const minDurationMsRef = useRef(options?.minDurationMs ?? DEFAULT_MIN_DURATION_MS);
  const minDurationOption = options?.minDurationMs ?? DEFAULT_MIN_DURATION_MS;
  useEffect(() => {
    minDurationMsRef.current = minDurationOption;
  }, [minDurationOption]);

  // Tracks how many `run()` calls are currently in flight on this hook
  // instance, so one call finishing early doesn't clear `saving` while a
  // sibling call is still pending.
  const inFlightRef = useRef(0);

  const run = useCallback(async <T,>(asyncFn: () => Promise<T>, runOptions?: RunOptions): Promise<T> => {
    const minDurationMs = runOptions?.minDurationMs ?? minDurationMsRef.current;
    const startedAt = Date.now();
    inFlightRef.current += 1;
    setSaving(true);

    try {
      const result = await asyncFn();
      const elapsed = Date.now() - startedAt;
      if (elapsed < minDurationMs) {
        await wait(minDurationMs - elapsed);
      }
      return result;
    } finally {
      inFlightRef.current = Math.max(0, inFlightRef.current - 1);
      if (inFlightRef.current === 0) {
        setSaving(false);
      }
    }
  }, []);

  return { saving, run };
}
