import { db, schema } from "@/db";
import { eq, desc } from "drizzle-orm";
import type { Contrato, ContratoEstado, CreateContratoInput } from "./types";

function toContrato(row: typeof schema.contratos.$inferSelect): Contrato {
  return {
    ...row,
    monto: Number(row.monto),
    estado: row.estado as ContratoEstado,
    created_at: row.created_at.toISOString(),
  };
}

export async function fetchContratos(): Promise<Contrato[]> {
  const rows = await db
    .select()
    .from(schema.contratos)
    .orderBy(desc(schema.contratos.created_at));
  return rows.map(toContrato);
}

export async function getContratoById(id: string): Promise<Contrato | null> {
  const rows = await db
    .select()
    .from(schema.contratos)
    .where(eq(schema.contratos.id, id));
  return rows[0] ? toContrato(rows[0]) : null;
}

async function nextNumero(): Promise<string> {
  const rows = await db
    .select({ numero: schema.contratos.numero })
    .from(schema.contratos)
    .orderBy(desc(schema.contratos.created_at))
    .limit(1);

  if (rows.length === 0) {
    const year = new Date().getFullYear();
    return `C-${year}-001`;
  }

  const last = rows[0].numero;
  const match = last.match(/C-(\d{4})-(\d{3,})/);
  if (!match) return `C-${new Date().getFullYear()}-001`;

  const year = new Date().getFullYear();
  const lastYear = parseInt(match[1]);
  const seq = lastYear === year ? parseInt(match[2]) + 1 : 1;
  return `C-${year}-${String(seq).padStart(3, "0")}`;
}

export async function createContrato(input: CreateContratoInput): Promise<Contrato> {
  const numero = await nextNumero();
  const rows = await db
    .insert(schema.contratos)
    .values({
      numero,
      cliente_nombre:    input.cliente_nombre,
      cliente_id_tipo:   input.cliente_id_tipo ?? null,
      cliente_id_numero: input.cliente_id_numero ?? null,
      descripcion:       input.descripcion,
      monto:             String(input.monto),
      moneda:            input.moneda,
      pais:              input.pais,
      fecha_inicio:      input.fecha_inicio ?? null,
      fecha_fin:         input.fecha_fin ?? null,
      condiciones:       input.condiciones ?? null,
      created_by:        input.created_by,
    })
    .returning();
  return toContrato(rows[0]);
}

export async function updateContratoEstado(id: string, estado: ContratoEstado): Promise<void> {
  await db
    .update(schema.contratos)
    .set({ estado })
    .where(eq(schema.contratos.id, id));
}
