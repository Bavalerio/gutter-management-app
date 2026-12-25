// @vitest-environment node
/** A signed contract can only be moved out of "firmado" by an administrator (local Postgres, rolled back). */
import { describe, it, expect, afterAll } from "vitest";
import { eq } from "drizzle-orm";
import { schema } from "@/db";
import type { DbExecutor } from "@/db/executor";
import { isLocalDatabase, withRollback, closeDb } from "@/__tests__/helpers/db";
import { updateContratoEstado } from "./queries";

async function usuario(tx: DbExecutor) {
  const [row] = await tx.select({ id: schema.profiles.id }).from(schema.profiles).limit(1);
  if (!row) throw new Error("Local database has no profile; run the seed first");
  return row.id;
}

async function contrato(tx: DbExecutor, estado: string) {
  const [row] = await tx.insert(schema.contratos).values({
    numero: `T-${crypto.randomUUID().slice(0, 8)}`, cliente_nombre: "Test", descripcion: "x", monto: "100", estado,
  }).returning();
  return row;
}

const estadoDe = async (tx: DbExecutor, id: string) =>
  (await tx.select().from(schema.contratos).where(eq(schema.contratos.id, id)))[0].estado;

describe.skipIf(!isLocalDatabase())("contract status lock (local Postgres)", () => {
  afterAll(closeDb);

  it("anyone can sign a draft, but a member cannot move a signed contract back", () => withRollback(async tx => {
    const user = await usuario(tx);
    const c = await contrato(tx, "borrador");

    await updateContratoEstado(c.id, "firmado", user, false, tx);
    expect(await estadoDe(tx, c.id)).toBe("firmado");

    await expect(tx.transaction(inner => updateContratoEstado(c.id, "borrador", user, false, inner))).rejects.toThrow(/administrador/);
    await expect(tx.transaction(inner => updateContratoEstado(c.id, "cancelado", user, false, inner))).rejects.toThrow(/administrador/);
    expect(await estadoDe(tx, c.id)).toBe("firmado");
  }));

  it("an administrator can, and the change is recorded in the history", () => withRollback(async tx => {
    const user = await usuario(tx);
    const c = await contrato(tx, "firmado");

    await updateContratoEstado(c.id, "borrador", user, true, tx);
    expect(await estadoDe(tx, c.id)).toBe("borrador");
    const log = await tx.select().from(schema.contratoAuditLog).where(eq(schema.contratoAuditLog.contrato_id, c.id));
    expect(log).toEqual([expect.objectContaining({ campo: "estado", valor_anterior: "firmado", valor_nuevo: "borrador", modificado_por: user })]);
  }));
});
