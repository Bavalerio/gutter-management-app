import { db, schema } from "@/db";
import { eq, desc, gte, lte, and, sql, ilike, or } from "drizzle-orm";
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

export async function insertSaleAtomic(input: CreateVentaInput): Promise<string> {
  const result = await db.execute(sql`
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

export async function updateSaleHeader(
  ventaId: string,
  changes: UpdateSaleHeaderInput,
  userId: string,
  motivo?: string,
): Promise<void> {
  const current = await db.select({
    cliente_nombre: schema.ventas.cliente_nombre,
    cliente_tel:    schema.ventas.cliente_tel,
    notas:          schema.ventas.notas,
  }).from(schema.ventas).where(eq(schema.ventas.id, ventaId)).limit(1);

  if (!current[0]) throw new Error("Factura no encontrada");

  await db.update(schema.ventas).set(changes).where(eq(schema.ventas.id, ventaId));

  const entries = (Object.entries(changes) as [keyof UpdateSaleHeaderInput, string | null | undefined][])
    .filter(([campo, val]) => String(current[0][campo] ?? "") !== String(val ?? ""))
    .map(([campo, val]) => ({
      venta_id:       ventaId,
      modificado_por: userId,
      campo,
      valor_anterior: current[0][campo] ?? null,
      valor_nuevo:    val ?? null,
      motivo:         motivo ?? null,
    }));

  if (entries.length > 0) {
    await db.insert(schema.ventaAuditLog).values(entries);
  }
}

export async function updateItemPrice(
  itemId: string,
  ventaId: string,
  newPrice: number,
  userId: string,
  motivo: string,
): Promise<void> {
  const item = await db.select({
    precio_unitario: schema.ventaItems.precio_unitario,
    descripcion:     schema.ventaItems.descripcion,
  }).from(schema.ventaItems).where(eq(schema.ventaItems.id, itemId)).limit(1);

  if (!item[0]) throw new Error("Item no encontrado");

  await db.update(schema.ventaItems)
    .set({ precio_unitario: String(newPrice) })
    .where(eq(schema.ventaItems.id, itemId));

  const items = await db.select({ subtotal: schema.ventaItems.subtotal })
    .from(schema.ventaItems)
    .where(eq(schema.ventaItems.venta_id, ventaId));

  const newTotal = items.reduce((s, i) => s + Number(i.subtotal ?? 0), 0);

  await db.update(schema.ventas)
    .set({ subtotal: String(newTotal), total: String(newTotal) })
    .where(eq(schema.ventas.id, ventaId));

  await db.update(schema.finanzas)
    .set({ monto: String(newTotal) })
    .where(and(eq(schema.finanzas.venta_id, ventaId), eq(schema.finanzas.tipo, "ingreso")));

  await db.insert(schema.ventaAuditLog).values({
    venta_id:       ventaId,
    modificado_por: userId,
    campo:          "item_precio_unitario",
    valor_anterior: String(item[0].precio_unitario ?? ""),
    valor_nuevo:    String(newPrice),
    motivo,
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

export async function convertProformaToSale(ventaId: string, userId: string): Promise<string> {
  const result = await db.execute(sql`
    SELECT public.convert_proforma_to_sale(${ventaId}::uuid, ${userId})
  `);
  return (result[0] as { convert_proforma_to_sale: string }).convert_proforma_to_sale;
}

export async function updateVentaEstado(
  ventaId: string,
  estado: VentaEstado,
  userId: string,
  motivo?: string,
): Promise<void> {
  const current = await db.select({ estado: schema.ventas.estado })
    .from(schema.ventas).where(eq(schema.ventas.id, ventaId)).limit(1);
  if (!current[0]) throw new Error("Factura no encontrada");
  if (current[0].estado === "anulada") throw new Error("No se puede cambiar el estado de una factura anulada");

  await db.update(schema.ventas).set({ estado }).where(eq(schema.ventas.id, ventaId));

  await db.insert(schema.ventaAuditLog).values({
    venta_id:       ventaId,
    modificado_por: userId,
    campo:          "estado",
    valor_anterior: current[0].estado,
    valor_nuevo:    estado,
    motivo:         motivo ?? null,
  });
}

export async function addVentaItem(
  ventaId: string,
  item: AddVentaItemInput,
  userId: string,
): Promise<void> {
  const venta = await db.select({ anulada: schema.ventas.anulada })
    .from(schema.ventas)
    .where(eq(schema.ventas.id, ventaId))
    .limit(1);

  if (!venta[0]) throw new Error("Factura no encontrada");
  if (venta[0].anulada) throw new Error("No se puede modificar una factura anulada");

  await db.insert(schema.ventaItems).values({
    venta_id:        ventaId,
    item_type:       item.item_type,
    descripcion:     item.descripcion,
    cantidad:        String(item.cantidad),
    precio_unitario: String(item.precio_unitario),
  });

  const items = await db.select({ subtotal: schema.ventaItems.subtotal })
    .from(schema.ventaItems)
    .where(eq(schema.ventaItems.venta_id, ventaId));

  const newTotal = items.reduce((s, i) => s + Number(i.subtotal ?? 0), 0);

  await db.update(schema.ventas)
    .set({ subtotal: String(newTotal), total: String(newTotal) })
    .where(eq(schema.ventas.id, ventaId));

  await db.update(schema.finanzas)
    .set({ monto: String(newTotal) })
    .where(and(eq(schema.finanzas.venta_id, ventaId), eq(schema.finanzas.tipo, "ingreso")));

  await db.insert(schema.ventaAuditLog).values({
    venta_id:       ventaId,
    modificado_por: userId,
    campo:          "item_agregado",
    valor_anterior: null,
    valor_nuevo:    `${item.descripcion} ×${item.cantidad}`,
    motivo:         "Línea agregada a factura existente",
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
