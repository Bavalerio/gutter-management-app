import { db, schema } from "@/db";
import { eq, desc, gte, lte, and, sql, ilike, or } from "drizzle-orm";
import { AppError } from "@/lib/errors";
import type { DbExecutor } from "@/db/executor";
import { PHYSICAL_ITEM_TYPES } from "./item-types";
import { MAX_AMOUNT, assertValidLineAmounts } from "./amounts";
import type {
  Venta, CreateVentaInput, SaleFilters, SalesSummary,
  UpdateSaleHeaderInput, VentaAuditLog, AddVentaItemInput,
  VentaEstado,
} from "./types";

function toVenta(v: typeof schema.ventas.$inferSelect & { venta_items: (typeof schema.ventaItems.$inferSelect)[] }): Venta {
  return {
    ...v,
    subtotal:    Number(v.subtotal),
    total:       Number(v.total),
    moneda:      v.moneda as "CRC" | "USD",
    pais:        v.pais as "CR" | "PA",
    estado:      v.estado as VentaEstado,
    tipo:        (v.tipo ?? "factura") as "factura" | "proforma",
    created_at:  v.created_at.toISOString(),
    anulada_at:  v.anulada_at?.toISOString() ?? null,
    venta_items: v.venta_items.map(i => ({
      ...i,
      cantidad:        Number(i.cantidad),
      precio_unitario: Number(i.precio_unitario),
      subtotal:        i.subtotal != null ? Number(i.subtotal) : 0,
    })),
  };
}

export async function fetchSales(filters?: SaleFilters): Promise<Venta[]> {
  const conditions = [];
  if (filters?.pais)   conditions.push(eq(schema.ventas.pais, filters.pais));
  if (filters?.moneda) conditions.push(eq(schema.ventas.moneda, filters.moneda));
  if (filters?.desde)  conditions.push(gte(schema.ventas.fecha, filters.desde));
  if (filters?.hasta)  conditions.push(lte(schema.ventas.fecha, filters.hasta));
  if (filters?.estado) conditions.push(eq(schema.ventas.estado, filters.estado));
  if (filters?.tipo)   conditions.push(eq(schema.ventas.tipo, filters.tipo));
  if (filters?.q) {
    const q = `%${filters.q}%`;
    conditions.push(or(
      ilike(schema.ventas.cliente_nombre, q),
      ilike(schema.ventas.numero_factura, q),
    )!);
  }

  const rows = await db.query.ventas.findMany({
    with: { venta_items: true },
    where: conditions.length ? and(...conditions) : undefined,
    orderBy: [desc(schema.ventas.fecha)],
  });

  return rows.map(r => toVenta(r as Parameters<typeof toVenta>[0]));
}

export async function fetchSaleById(id: string): Promise<Venta | null> {
  const row = await db.query.ventas.findFirst({
    with: { venta_items: true },
    where: eq(schema.ventas.id, id),
  });
  if (!row) return null;
  return toVenta(row as Parameters<typeof toVenta>[0]);
}

export async function insertSaleAtomic(input: CreateVentaInput, executor: DbExecutor = db): Promise<string> {
  const result = await executor.execute(sql`
    SELECT public.create_sale_atomic(
      ${JSON.stringify({
        fecha:          input.fecha,
        cliente_nombre: input.cliente_nombre ?? "",
        cliente_tel:    input.cliente_tel ?? "",
        subtotal:       input.subtotal,
        total:          input.total,
        moneda:         input.moneda,
        pais:           input.pais,
        notas:          input.notas ?? "",
        created_by:     input.created_by,
        tipo:           input.tipo ?? "factura",
      })}::jsonb,
      ${JSON.stringify(input.items.map(item => ({
        item_type:       item.item_type,
        item_id:         item.item_id ?? "",
        descripcion:     item.descripcion,
        cantidad:        item.cantidad,
        precio_unitario: item.precio_unitario,
      })))}::jsonb
    )
  `);
  return (result[0] as { create_sale_atomic: string }).create_sale_atomic;
}

const HEADER_FIELDS = { cliente_nombre: 200, cliente_tel: 50, notas: 2000 } as const;

/** Only the whitelisted header fields, as trimmed strings or null; anything else is a client bug or an attack. */
export function sanitizeHeaderChanges(changes: unknown): UpdateSaleHeaderInput {
  if (!changes || typeof changes !== "object" || Array.isArray(changes)) throw new AppError("INVALID_DATA");
  const clean: UpdateSaleHeaderInput = {};
  for (const [key, value] of Object.entries(changes as Record<string, unknown>)) {
    if (!(key in HEADER_FIELDS)) throw new AppError("INVALID_DATA");
    if (value !== null && typeof value !== "string") throw new AppError("INVALID_DATA");
    const text = value === null ? null : value.trim();
    if (text !== null && text.length > HEADER_FIELDS[key as keyof typeof HEADER_FIELDS]) throw new AppError("INVALID_DATA");
    clean[key as keyof UpdateSaleHeaderInput] = text === "" ? null : text;
  }
  if (Object.keys(clean).length === 0) throw new AppError("INVALID_DATA");
  return clean;
}

export async function updateSaleHeader(
  ventaId: string,
  rawChanges: UpdateSaleHeaderInput,
  userId: string,
  motivo?: string,
  executor: DbExecutor = db,
): Promise<void> {
  const changes = sanitizeHeaderChanges(rawChanges);

  await executor.transaction(async tx => {
    const [current] = await tx.select({
      cliente_nombre: schema.ventas.cliente_nombre,
      cliente_tel:    schema.ventas.cliente_tel,
      notas:          schema.ventas.notas,
      anulada:        schema.ventas.anulada,
    }).from(schema.ventas).where(eq(schema.ventas.id, ventaId)).for("update");

    if (!current) throw new AppError("INVOICE_NOT_FOUND");
    if (current.anulada) throw new AppError("INVOICE_VOIDED_EDIT");

    await tx.update(schema.ventas).set(changes).where(eq(schema.ventas.id, ventaId));

    const entries = (Object.entries(changes) as [keyof UpdateSaleHeaderInput, string | null][])
      .filter(([campo, val]) => String(current[campo] ?? "") !== String(val ?? ""))
      .map(([campo, val]) => ({
        venta_id:       ventaId,
        modificado_por: userId,
        campo,
        valor_anterior: current[campo] ?? null,
        valor_nuevo:    val,
        motivo:         motivo ?? null,
      }));

    if (entries.length > 0) {
      await tx.insert(schema.ventaAuditLog).values(entries);
    }
  });
}

const PRICE_MAX = MAX_AMOUNT;

export async function updateItemPrice(
  itemId: string,
  ventaId: string,
  newPrice: number,
  userId: string,
  motivo: string,
  executor: DbExecutor = db,
): Promise<void> {
  if (typeof newPrice !== "number" || !Number.isFinite(newPrice) || newPrice < 0 || newPrice > PRICE_MAX) {
    throw new AppError("INVALID_AMOUNT");
  }

  await executor.transaction(async tx => {
    const [venta] = await tx.select({ anulada: schema.ventas.anulada })
      .from(schema.ventas).where(eq(schema.ventas.id, ventaId)).for("update");
    if (!venta) throw new AppError("INVOICE_NOT_FOUND");
    if (venta.anulada) throw new AppError("INVOICE_VOIDED_EDIT");

    // The line must belong to this sale, otherwise totals of the wrong sale would be rewritten.
    const [item] = await tx.select({ precio_unitario: schema.ventaItems.precio_unitario })
      .from(schema.ventaItems)
      .where(and(eq(schema.ventaItems.id, itemId), eq(schema.ventaItems.venta_id, ventaId)));
    if (!item) throw new AppError("ITEM_NOT_FOUND");

    await tx.update(schema.ventaItems)
      .set({ precio_unitario: String(newPrice) })
      .where(eq(schema.ventaItems.id, itemId));

    const items = await tx.select({ subtotal: schema.ventaItems.subtotal })
      .from(schema.ventaItems)
      .where(eq(schema.ventaItems.venta_id, ventaId));

    const newTotal = items.reduce((sum, i) => sum + Number(i.subtotal ?? 0), 0);

    await tx.update(schema.ventas)
      .set({ subtotal: String(newTotal), total: String(newTotal) })
      .where(eq(schema.ventas.id, ventaId));

    await tx.update(schema.finanzas)
      .set({ monto: String(newTotal) })
      .where(and(eq(schema.finanzas.venta_id, ventaId), eq(schema.finanzas.tipo, "ingreso")));

    await tx.insert(schema.ventaAuditLog).values({
      venta_id:       ventaId,
      modificado_por: userId,
      campo:          "item_precio_unitario",
      valor_anterior: String(item.precio_unitario ?? ""),
      valor_nuevo:    String(newPrice),
      motivo,
    });
  });
}

export async function fetchAuditLog(ventaId: string): Promise<VentaAuditLog[]> {
  const rows = await db.query.ventaAuditLog.findMany({
    with: { profiles: { columns: { full_name: true } } },
    where: eq(schema.ventaAuditLog.venta_id, ventaId),
    orderBy: [desc(schema.ventaAuditLog.modificado_at)],
  });

  return rows.map(r => ({
    ...r,
    modificado_at: r.modificado_at.toISOString(),
    profiles: r.profiles ?? null,
  })) as VentaAuditLog[];
}

export async function voidSale(ventaId: string, userId: string, motivo: string): Promise<void> {
  await db.execute(sql`
    SELECT public.void_sale(${ventaId}::uuid, ${userId}, ${motivo})
  `);
}

export async function convertProformaToSale(ventaId: string, userId: string, executor: DbExecutor = db): Promise<string> {
  const result = await executor.execute(sql`
    SELECT public.convert_proforma_to_sale(${ventaId}::uuid, ${userId})
  `);
  return (result[0] as { convert_proforma_to_sale: string }).convert_proforma_to_sale;
}

/** Payment states a user may set. "anulada" is reached only by voiding (which also reverses stock and finance). */
export const PAYMENT_ESTADOS = ["pendiente", "abono", "pagada"] as const;

export async function updateVentaEstado(
  ventaId: string,
  estado: VentaEstado,
  userId: string,
  motivo?: string,
  executor: DbExecutor = db,
): Promise<void> {
  if (!(PAYMENT_ESTADOS as readonly string[]).includes(estado)) throw new AppError("INVALID_STATE");

  await executor.transaction(async tx => {
    const [current] = await tx.select({ estado: schema.ventas.estado, anulada: schema.ventas.anulada, tipo: schema.ventas.tipo })
      .from(schema.ventas).where(eq(schema.ventas.id, ventaId)).for("update");
    if (!current) throw new AppError("INVOICE_NOT_FOUND");
    if (current.anulada || current.estado === "anulada") throw new AppError("INVOICE_VOIDED_STATE");
    // A proforma has no payment yet; it gets one once converted into an invoice.
    if (current.tipo === "proforma") throw new AppError("INVALID_STATE");

    await tx.update(schema.ventas).set({ estado }).where(eq(schema.ventas.id, ventaId));

    await tx.insert(schema.ventaAuditLog).values({
      venta_id:       ventaId,
      modificado_por: userId,
      campo:          "estado",
      valor_anterior: current.estado,
      valor_nuevo:    estado,
      motivo:         motivo ?? null,
    });
  });
}

export async function addVentaItem(
  ventaId: string,
  item: AddVentaItemInput,
  userId: string,
  executor: DbExecutor = db,
): Promise<void> {
  // Validate before touching the database: bad numbers are a 400, not a constraint violation (500).
  const { cantidad, precio_unitario } = assertValidLineAmounts(item.cantidad, item.precio_unitario);
  item = { ...item, cantidad, precio_unitario };

  await executor.transaction(async tx => {
    const [venta] = await tx.select({ anulada: schema.ventas.anulada, tipo: schema.ventas.tipo })
      .from(schema.ventas)
      .where(eq(schema.ventas.id, ventaId))
      .for("update");

    if (!venta) throw new AppError("INVOICE_NOT_FOUND");
    if (venta.anulada) throw new AppError("INVOICE_VOIDED_EDIT");

    const physical = PHYSICAL_ITEM_TYPES.includes(item.item_type as (typeof PHYSICAL_ITEM_TYPES)[number]);
    let itemId: string | null = null;

    if (physical) {
      if (!item.item_id) throw new AppError("MATERIAL_REQUIRED");

      const [stock] = await tx.select({ categoria: schema.inventoryItems.categoria, nombre: schema.inventoryItems.nombre })
        .from(schema.inventoryItems)
        .where(eq(schema.inventoryItems.id, item.item_id))
        .for("update");
      if (!stock || stock.categoria !== item.item_type) throw new AppError("MATERIAL_TYPE_MISMATCH");
      itemId = item.item_id;

      // A proforma is a quote: stock is taken when it is converted into an invoice.
      if (venta.tipo === "factura") {
        const updated = await tx.update(schema.inventoryItems)
          .set({
            cantidad:   sql`${schema.inventoryItems.cantidad} - ${item.cantidad}`,
            updated_at: sql`now()`,
          })
          .where(and(
            eq(schema.inventoryItems.id, itemId),
            sql`${schema.inventoryItems.cantidad} >= ${item.cantidad}`,
          ))
          .returning({ id: schema.inventoryItems.id });
        if (updated.length === 0) throw new AppError("STOCK_INSUFFICIENT", { nombre: stock.nombre });
      }
    }

    await tx.insert(schema.ventaItems).values({
      venta_id:        ventaId,
      item_type:       item.item_type,
      item_id:         itemId,
      descripcion:     item.descripcion,
      cantidad:        String(item.cantidad),
      precio_unitario: String(item.precio_unitario),
    });

    const items = await tx.select({ subtotal: schema.ventaItems.subtotal })
      .from(schema.ventaItems)
      .where(eq(schema.ventaItems.venta_id, ventaId));

    const newTotal = items.reduce((sum, i) => sum + Number(i.subtotal ?? 0), 0);

    await tx.update(schema.ventas)
      .set({ subtotal: String(newTotal), total: String(newTotal) })
      .where(eq(schema.ventas.id, ventaId));

    await tx.update(schema.finanzas)
      .set({ monto: String(newTotal) })
      .where(and(eq(schema.finanzas.venta_id, ventaId), eq(schema.finanzas.tipo, "ingreso")));

    await tx.insert(schema.ventaAuditLog).values({
      venta_id:       ventaId,
      modificado_por: userId,
      campo:          "item_agregado",
      valor_anterior: null,
      valor_nuevo:    `${item.descripcion} ×${item.cantidad}`,
      motivo:         "Línea agregada a factura existente",
    });
  });
}

export async function fetchSalesSummary(): Promise<SalesSummary> {
  const rows = await db.select({
    total:  schema.ventas.total,
    moneda: schema.ventas.moneda,
    pais:   schema.ventas.pais,
  }).from(schema.ventas).where(and(eq(schema.ventas.anulada, false), eq(schema.ventas.tipo, "factura")));

  const summary: SalesSummary = {
    total_ventas: rows.reduce((s, r) => s + Number(r.total), 0),
    num_ventas:   rows.length,
    por_pais: {
      CR: { total: 0, count: 0, moneda: "CRC" },
      PA: { total: 0, count: 0, moneda: "USD" },
    },
  };

  rows.forEach(r => {
    const p = r.pais as "CR" | "PA";
    summary.por_pais[p].total  += Number(r.total);
    summary.por_pais[p].count  += 1;
    summary.por_pais[p].moneda  = r.moneda as "CRC" | "USD";
  });

  return summary;
}
