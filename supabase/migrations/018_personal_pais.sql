-- Add pais and moneda to personal table
ALTER TABLE personal
  ADD COLUMN IF NOT EXISTS pais    TEXT NOT NULL DEFAULT 'CR'  CHECK (pais    IN ('CR', 'PA')),
  ADD COLUMN IF NOT EXISTS moneda  TEXT NOT NULL DEFAULT 'CRC' CHECK (moneda  IN ('CRC', 'USD'));
