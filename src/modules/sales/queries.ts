import { getSupabaseServerClient } from "@/lib/supabase/server";
import type {
  Venta, CreateVentaInput, SaleFilters, SalesSummary,
  UpdateSaleHeaderInput, VentaAuditLog, AddVentaItemInput,
} from "./types";

export async function fetchSales(filters?: SaleFilters): Promise<Venta[]> {
  const sb = await getSupabaseServerClient();
  let q = sb.from("ventas").select("*, venta_items(*)").order("fecha", { ascending: false });

  if (filters?.pais)   q = q.eq("pais", filters.pais);
  if (filters?.moneda) q = q.eq("moneda", filters.moneda);
  if (filters?.desde)  q = q.gte("fecha", filters.desde);
  if (filters?.hasta)  q = q.lte("fecha", filters.hasta);

  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function fetchSaleById(id: string): Promise<Venta | null> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb
    .from("ventas")
    .select("*, venta_items(*)")
    .eq("id", id)
    .single();
  if (error) return null;
  return data;
}

export async function insertSaleAtomic(input: CreateVentaInput): Promise<string> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.rpc("create_sale_atomic", {
    p_venta: {
      fecha: input.fecha,
      cliente_nombre: input.cliente_nombre ?? "",
      cliente_tel: input.cliente_tel ?? "",
      subtotal: input.subtotal,
      total: input.total,
      moneda: input.moneda,
      pais: input.pais,
      notas: input.notas ?? "",
      created_by: input.created_by,
    },
    p_items: input.items.map(item => ({
      item_type: item.item_type,
      item_id: item.item_id ?? "",
      descripcion: item.descripcion,
      cantidad: item.cantidad,
      precio_unitario: item.precio_unitario,
    })),
  });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function updateSaleHeader(
  ventaId: string,
  changes: UpdateSaleHeaderInput,
  userId: string,
  motivo?: string,
): Promise<void> {
  const sb = await getSupabaseServerClient();

  const { data: current, error: fetchErr } = await sb
    .from("ventas")
    .select("cliente_nombre, cliente_tel, notas")
    .eq("id", ventaId)
    .single();
  if (fetchErr) throw new Error(fetchErr.message);

  const { error: updateErr } = await sb.from("ventas").update(changes).eq("id", ventaId);
  if (updateErr) throw new Error(updateErr.message);

  const entries = (Object.entries(changes) as [keyof UpdateSaleHeaderInput, string | null | undefined][])
    .filter(([campo, val]) => String(current?.[campo] ?? "") !== String(val ?? ""))
    .map(([campo, val]) => ({
      venta_id: ventaId,
      modificado_por: userId,
      campo,
      valor_anterior: current?.[campo] ?? null,
      valor_nuevo: val ?? null,
      motivo: motivo ?? null,
    }));

  if (entries.length > 0) {
    const { error: logErr } = await sb.from("venta_audit_log").insert(entries);
    if (logErr) throw new Error(logErr.message);
  }
}

export async function updateItemPrice(
  itemId: string,
  ventaId: string,
  newPrice: number,
  userId: string,
  motivo: string,
): Promise<void> {
  const sb = await getSupabaseServerClient();

  const { data: item, error: fetchErr } = await sb
    .from("venta_items")
    .select("precio_unitario, descripcion")
    .eq("id", itemId)
    .single();
  if (fetchErr) throw new Error(fetchErr.message);

  const { error: updateErr } = await sb
    .from("venta_items")
    .update({ precio_unitario: newPrice })
    .eq("id", itemId);
  if (updateErr) throw new Error(updateErr.message);

  // Recalculate from the generated subtotal column
  const { data: items, error: itemsErr } = await sb
    .from("venta_items")
    .select("subtotal")
    .eq("venta_id", ventaId);
  if (itemsErr) throw new Error(itemsErr.message);

  const newTotal = (items ?? []).reduce((s, i) => s + Number(i.subtotal), 0);

  const { error: ventaErr } = await sb
    .from("ventas")
    .update({ subtotal: newTotal, total: newTotal })
    .eq("id", ventaId);
  if (ventaErr) throw new Error(ventaErr.message);

  // Keep the finanzas income record in sync
  await sb
    .from("finanzas")
    .update({ monto: newTotal })
    .eq("venta_id", ventaId)
    .eq("tipo", "ingreso");

  const { error: logErr } = await sb.from("venta_audit_log").insert({
    venta_id: ventaId,
    modificado_por: userId,
    campo: "item_precio_unitario",
    valor_anterior: String(item?.precio_unitario ?? ""),
    valor_nuevo: String(newPrice),
    motivo,
  });
  if (logErr) throw new Error(logErr.message);
}

export async function fetchAuditLog(ventaId: string): Promise<VentaAuditLog[]> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb
    .from("venta_audit_log")
    .select("*, profiles(full_name)")
    .eq("venta_id", ventaId)
    .order("modificado_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function voidSale(ventaId: string, userId: string, motivo: string): Promise<void> {
  const sb = await getSupabaseServerClient();
  const { error } = await sb.rpc("void_sale", {
    p_venta_id: ventaId,
    p_user_id:  userId,
    p_motivo:   motivo,
  });
  if (error) throw new Error(error.message);
}

export async function addVentaItem(
  ventaId: string,
  item: AddVentaItemInput,
  userId: string,
): Promise<void> {
  const sb = await getSupabaseServerClient();

  const { data: venta, error: ventaErr } = await sb
    .from("ventas").select("anulada").eq("id", ventaId).single();
  if (ventaErr || !venta) throw new Error("Factura no encontrada");
  if (venta.anulada) throw new Error("No se puede modificar una factura anulada");

  const { error: insertErr } = await sb.from("venta_items").insert({
    venta_id: ventaId,
    item_type: item.item_type,
    descripcion: item.descripcion,
    cantidad: item.cantidad,
    precio_unitario: item.precio_unitario,
  });
  if (insertErr) throw new Error(insertErr.message);

  const { data: items, error: itemsErr } = await sb
    .from("venta_items").select("subtotal").eq("venta_id", ventaId);
  if (itemsErr) throw new Error(itemsErr.message);

  const newTotal = (items ?? []).reduce((s, i) => s + Number(i.subtotal), 0);

  const { error: updateErr } = await sb
    .from("ventas").update({ subtotal: newTotal, total: newTotal }).eq("id", ventaId);
  if (updateErr) throw new Error(updateErr.message);

  await sb.from("finanzas")
    .update({ monto: newTotal })
    .eq("venta_id", ventaId).eq("tipo", "ingreso");

  await sb.from("venta_audit_log").insert({
    venta_id: ventaId,
    modificado_por: userId,
    campo: "item_agregado",
    valor_anterior: null,
    valor_nuevo: `${item.descripcion} ×${item.cantidad}`,
    motivo: "Línea agregada a factura existente",
  });
}

export async function fetchSalesSummary(): Promise<SalesSummary> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("ventas").select("total, moneda, pais").eq("anulada", false);
  if (error) throw new Error(error.message);

  const rows = data ?? [];
  const summary: SalesSummary = {
    total_ventas: rows.reduce((s, r) => s + r.total, 0),
    num_ventas: rows.length,
    por_pais: {
      CR: { total: 0, count: 0, moneda: "CRC" },
      PA: { total: 0, count: 0, moneda: "USD" },
    },
  };

  rows.forEach(r => {
    const p = r.pais as "CR" | "PA";
    summary.por_pais[p].total += r.total;
    summary.por_pais[p].count += 1;
    summary.por_pais[p].moneda = r.moneda;
  });

  return summary;
}
