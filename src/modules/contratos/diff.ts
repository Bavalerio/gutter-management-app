import type { Contrato, UpdateContratoInput } from "./types";

export const TRACKED_FIELDS = [
  "cliente_nombre", "cliente_id_tipo", "cliente_id_numero", "descripcion",
  "monto", "moneda", "pais", "fecha_inicio", "fecha_fin", "condiciones",
] as const;

export type TrackedField = (typeof TRACKED_FIELDS)[number];

export interface FieldChange {
  campo: TrackedField;
  valor_anterior: string | null;
  valor_nuevo: string | null;
}

const asText = (v: unknown): string | null =>
  v === null || v === undefined || v === "" ? null : String(v);

export function diffContrato(current: Contrato, next: UpdateContratoInput): FieldChange[] {
  return TRACKED_FIELDS.flatMap(campo => {
    const before = asText(current[campo]);
    const after = asText(next[campo]);
    return before === after ? [] : [{ campo, valor_anterior: before, valor_nuevo: after }];
  });
}
