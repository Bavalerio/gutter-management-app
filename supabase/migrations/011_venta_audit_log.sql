-- Migration 011: Audit log for invoice edits
-- Records every field change, who made it, and the stated reason.

CREATE TABLE venta_audit_log (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venta_id        UUID NOT NULL REFERENCES ventas(id) ON DELETE CASCADE,
  modificado_por  UUID REFERENCES profiles(id) ON DELETE SET NULL,
  modificado_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  campo           TEXT NOT NULL,
  valor_anterior  TEXT,
  valor_nuevo     TEXT,
  motivo          TEXT
);

ALTER TABLE venta_audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can manage venta_audit_log"
  ON venta_audit_log FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE INDEX idx_audit_log_venta_id ON venta_audit_log(venta_id);
