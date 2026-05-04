-- Migration 009: Personal (staff) + Asistencia (weekly attendance)

CREATE TABLE personal (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre      TEXT NOT NULL,
  puesto      TEXT NOT NULL,
  salario     NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (salario >= 0),
  activo      BOOLEAN NOT NULL DEFAULT true,
  created_by  UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE asistencia (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  personal_id  UUID NOT NULL REFERENCES personal(id) ON DELETE CASCADE,
  fecha        DATE NOT NULL,
  presente     BOOLEAN NOT NULL DEFAULT false,
  notas        TEXT,
  created_by   UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (personal_id, fecha)
);

CREATE TRIGGER trg_personal_updated_at
  BEFORE UPDATE ON personal FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE personal    ENABLE ROW LEVEL SECURITY;
ALTER TABLE asistencia  ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can manage personal"
  ON personal FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated can manage asistencia"
  ON asistencia FOR ALL TO authenticated USING (true) WITH CHECK (true);
