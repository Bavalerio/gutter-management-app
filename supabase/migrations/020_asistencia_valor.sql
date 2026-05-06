-- Migration 020: Half-day attendance support
-- Adds a `valor` column to asistencia: 0 = absent, 0.5 = half day, 1 = full day.
-- Existing rows are backfilled from the boolean `presente` column.

ALTER TABLE asistencia
  ADD COLUMN IF NOT EXISTS valor NUMERIC(3,1) NOT NULL DEFAULT 1
    CHECK (valor IN (0, 0.5, 1));

-- Sync existing records: absent rows → 0, present rows → 1 (default already covers present=true)
UPDATE asistencia SET valor = 0 WHERE presente = false;
