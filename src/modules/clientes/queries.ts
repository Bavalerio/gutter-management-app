import { db } from "@/db";
import { clientes } from "@/db/schema";
import { eq, ilike, and, or } from "drizzle-orm";
import type { Cliente, CreateClienteInput, UpdateClienteInput } from "./types";

export async function fetchClientes(q?: string): Promise<Cliente[]> {
  const baseQuery = db
    .select()
    .from(clientes)
    .where(eq(clientes.activo, true))
    .orderBy(clientes.nombre);

  if (q?.trim()) {
    const term = `%${q.trim()}%`;
    return db
      .select()
      .from(clientes)
      .where(
        and(
          eq(clientes.activo, true),
          or(
            ilike(clientes.nombre, term),
            ilike(clientes.telefono, term),
            ilike(clientes.email, term),
            ilike(clientes.id_numero, term),
          ),
        ),
      )
      .orderBy(clientes.nombre) as unknown as Cliente[];
  }

  return baseQuery as unknown as Cliente[];
}

export async function getClienteById(id: string): Promise<Cliente | null> {
  const rows = await db
    .select()
    .from(clientes)
    .where(eq(clientes.id, id))
    .limit(1);
  return (rows[0] as unknown as Cliente) ?? null;
}

export async function createCliente(input: CreateClienteInput): Promise<Cliente> {
  const rows = await db
    .insert(clientes)
    .values({
      nombre:     input.nombre.trim(),
      telefono:   input.telefono?.trim() || null,
      email:      input.email?.trim()    || null,
      pais:       input.pais,
      id_tipo:    input.id_tipo          || null,
      id_numero:  input.id_numero?.trim()|| null,
      notas:      input.notas?.trim()    || null,
      created_by: input.created_by,
    })
    .returning();
  return rows[0] as unknown as Cliente;
}

export async function updateCliente(id: string, input: UpdateClienteInput): Promise<Cliente> {
  const rows = await db
    .update(clientes)
    .set({
      ...input,
      updated_at: new Date(),
    })
    .where(eq(clientes.id, id))
    .returning();
  return rows[0] as unknown as Cliente;
}

export async function deactivateCliente(id: string): Promise<void> {
  await db
    .update(clientes)
    .set({ activo: false, updated_at: new Date() })
    .where(eq(clientes.id, id));
}
