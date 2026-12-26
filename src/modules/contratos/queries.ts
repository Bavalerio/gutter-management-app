import { db, schema } from "@/db";
import { eq, desc } from "drizzle-orm";
import type { Contrato, ContratoAuditEntry, ContratoEstado, CreateContratoInput, UpdateContratoInput } from "./types";
import { diffContrato } from "./diff";
import type { DbExecutor } from "@/db/executor";
import { AppError } from "@/lib/errors";
import { yearIn } from "@/lib/business-date";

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

async function nextNumero(pais: string, executor: DbExecutor): Promise<string> {
  const year = yearIn(pais);
  const rows = await executor
    .select({ numero: schema.contratos.numero })
    .from(schema.contratos)
    .orderBy(desc(schema.contratos.created_at))
    .limit(1);

  if (rows.length === 0) {
    return `C-${year}-001`;
  }

  const last = rows[0].numero;
  const match = last.match(/C-(\d{4})-(\d{3,})/);
  if (!match) return `C-${year}-001`;

  const lastYear = parseInt(match[1]);
  const seq = lastYear === year ? parseInt(match[2]) + 1 : 1;
  return `C-${year}-${String(seq).padStart(3, "0")}`;
}

export async function createContrato(input: CreateContratoInput, executor: DbExecutor = db): Promise<Contrato> {
  const numero = await nextNumero(input.pais, executor);
  const rows = await executor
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

export async function updateContrato(id: string, input: UpdateContratoInput, userId: string): Promise<Contrato> {
  return db.transaction(async tx => {
    const [current] = await tx.select().from(schema.contratos).where(eq(schema.contratos.id, id)).for("update");
    if (!current) throw new AppError("CONTRACT_NOT_FOUND");
    if (current.estado !== "borrador") throw new AppError("CONTRACT_NOT_DRAFT");

    const changes = diffContrato(toContrato(current), input);

    const [row] = await tx
      .update(schema.contratos)
      .set({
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
      })
      .where(eq(schema.contratos.id, id))
      .returning();

    if (changes.length > 0) {
      await tx.insert(schema.contratoAuditLog).values(
        changes.map(c => ({ contrato_id: id, modificado_por: userId, ...c })),
      );
    }
    return toContrato(row);
  });
}

/**
 * Changes a contract's status. Once signed, only an administrator may move it out of "firmado"
 * (back to draft or to cancelled): a signed contract is an agreement, not a working copy.
 */
export async function updateContratoEstado(
  id: string,
  estado: ContratoEstado,
  userId: string,
  isAdmin = false,
  executor: DbExecutor = db,
): Promise<void> {
  await executor.transaction(async tx => {
    const [current] = await tx.select({ estado: schema.contratos.estado }).from(schema.contratos).where(eq(schema.contratos.id, id)).for("update");
    if (!current) throw new AppError("CONTRACT_NOT_FOUND");
    if (current.estado === estado) return;
    if (current.estado === "firmado" && !isAdmin) throw new AppError("ADMIN_REQUIRED");

    await tx.update(schema.contratos).set({ estado }).where(eq(schema.contratos.id, id));
    await tx.insert(schema.contratoAuditLog).values({
      contrato_id: id,
      modificado_por: userId,
      campo: "estado",
      valor_anterior: current.estado,
      valor_nuevo: estado,
    });
  });
}

export async function fetchContratoAuditLog(contratoId: string): Promise<ContratoAuditEntry[]> {
  const rows = await db.query.contratoAuditLog.findMany({
    with: { profiles: { columns: { full_name: true } } },
    where: eq(schema.contratoAuditLog.contrato_id, contratoId),
    orderBy: [desc(schema.contratoAuditLog.modificado_at)],
  });
  return rows.map(r => ({
    ...r,
    modificado_at: r.modificado_at.toISOString(),
    profiles: r.profiles ?? null,
  }));
}
