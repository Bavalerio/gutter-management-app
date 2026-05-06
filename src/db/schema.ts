import {
  pgTable, text, integer, numeric, boolean, timestamp, date, uuid, pgView, jsonb,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";

// ── Profiles ──────────────────────────────────────────────────────────────────
export const profiles = pgTable("profiles", {
  id:                   text("id").primaryKey(),
  full_name:            text("full_name"),
  role:                 text("role").notNull().default("operario"),
  pais_default:         text("pais_default").notNull().default("CR"),
  locale:               text("locale").notNull().default("es"),
  last_password_change: timestamp("last_password_change", { withTimezone: true }),
  created_at:           timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Inventory ─────────────────────────────────────────────────────────────────
export const laminas = pgTable("laminas", {
  id:              uuid("id").primaryKey().defaultRandom(),
  tipo_calibre:    text("tipo_calibre").notNull(),
  ancho:           integer("ancho").notNull(),
  largo:           numeric("largo", { precision: 10, scale: 2 }).notNull(),
  cantidad:        integer("cantidad").notNull().default(0),
  precio_unitario: numeric("precio_unitario", { precision: 12, scale: 2 }),
  notas:           text("notas"),
  created_by:      text("created_by").references(() => profiles.id, { onDelete: "set null" }),
  created_at:      timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updated_at:      timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const tornillos = pgTable("tornillos", {
  id:              uuid("id").primaryKey().defaultRandom(),
  tipo:            text("tipo").notNull(),
  longitud:        numeric("longitud", { precision: 10, scale: 2 }).notNull(),
  cantidad:        integer("cantidad").notNull().default(0),
  precio_unitario: numeric("precio_unitario", { precision: 12, scale: 2 }),
  notas:           text("notas"),
  created_by:      text("created_by").references(() => profiles.id, { onDelete: "set null" }),
  created_at:      timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updated_at:      timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const duretanes = pgTable("duretanes", {
  id:              uuid("id").primaryKey().defaultRandom(),
  tipo:            text("tipo").notNull(),
  cantidad:        integer("cantidad").notNull().default(0),
  precio_unitario: numeric("precio_unitario", { precision: 12, scale: 2 }),
  notas:           text("notas"),
  created_by:      text("created_by").references(() => profiles.id, { onDelete: "set null" }),
  created_at:      timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updated_at:      timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const herramientas = pgTable("herramientas", {
  id:         uuid("id").primaryKey().defaultRandom(),
  nombre:     text("nombre").notNull(),
  estado:     text("estado").notNull().default("bueno"),
  cantidad:   integer("cantidad").notNull().default(0),
  notas:      text("notas"),
  created_by: text("created_by").references(() => profiles.id, { onDelete: "set null" }),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const canoas = pgTable("canoas", {
  id:               uuid("id").primaryKey().defaultRandom(),
  calibre:          text("calibre").notNull(),
  tamano_pulgadas:  numeric("tamano_pulgadas", { precision: 10, scale: 2 }).notNull(),
  longitud:         numeric("longitud", { precision: 10, scale: 2 }).notNull(),
  cantidad:         numeric("cantidad", { precision: 10, scale: 2 }).notNull().default("0"),
  precio_por_metro: numeric("precio_por_metro", { precision: 12, scale: 2 }),
  notas:            text("notas"),
  created_by:       text("created_by").references(() => profiles.id, { onDelete: "set null" }),
  created_at:       timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updated_at:       timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const bajantes = pgTable("bajantes", {
  id:               uuid("id").primaryKey().defaultRandom(),
  tipo:             text("tipo").notNull(),
  calibre:          text("calibre").notNull(),
  tamano_pulgadas:  numeric("tamano_pulgadas", { precision: 10, scale: 2 }).notNull(),
  longitud:         numeric("longitud", { precision: 10, scale: 2 }).notNull(),
  cantidad:         numeric("cantidad", { precision: 10, scale: 2 }).notNull().default("0"),
  precio_por_metro: numeric("precio_por_metro", { precision: 12, scale: 2 }),
  notas:            text("notas"),
  created_by:       text("created_by").references(() => profiles.id, { onDelete: "set null" }),
  created_at:       timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updated_at:       timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const cumbreras = pgTable("cumbreras", {
  id:               uuid("id").primaryKey().defaultRandom(),
  calibre:          text("calibre").notNull(),
  tamano_pulgadas:  numeric("tamano_pulgadas", { precision: 10, scale: 2 }).notNull(),
  longitud:         numeric("longitud", { precision: 10, scale: 2 }).notNull(),
  cantidad:         numeric("cantidad", { precision: 10, scale: 2 }).notNull().default("0"),
  precio_por_metro: numeric("precio_por_metro", { precision: 12, scale: 2 }),
  notas:            text("notas"),
  created_by:       text("created_by").references(() => profiles.id, { onDelete: "set null" }),
  created_at:       timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updated_at:       timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const conos = pgTable("conos", {
  id:               uuid("id").primaryKey().defaultRandom(),
  longitud:         numeric("longitud", { precision: 10, scale: 2 }).notNull(),
  cantidad:         numeric("cantidad", { precision: 10, scale: 2 }).notNull().default("0"),
  precio_por_metro: numeric("precio_por_metro", { precision: 12, scale: 2 }),
  notas:            text("notas"),
  created_by:       text("created_by").references(() => profiles.id, { onDelete: "set null" }),
  created_at:       timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updated_at:       timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const otrosMateriales = pgTable("otros_materiales", {
  id:               uuid("id").primaryKey().defaultRandom(),
  descripcion:      text("descripcion").notNull(),
  calibre:          text("calibre"),
  tamano_pulgadas:  numeric("tamano_pulgadas", { precision: 10, scale: 2 }),
  longitud:         numeric("longitud", { precision: 10, scale: 2 }),
  cantidad:         numeric("cantidad", { precision: 10, scale: 2 }).notNull().default("0"),
  precio_por_metro: numeric("precio_por_metro", { precision: 12, scale: 2 }),
  notas:            text("notas"),
  created_by:       text("created_by").references(() => profiles.id, { onDelete: "set null" }),
  created_at:       timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updated_at:       timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Clientes ──────────────────────────────────────────────────────────────────
export const clientes = pgTable("clientes", {
  id:         uuid("id").primaryKey().defaultRandom(),
  nombre:     text("nombre").notNull(),
  telefono:   text("telefono"),
  email:      text("email"),
  pais:       text("pais").notNull().default("CR"),
  id_tipo:    text("id_tipo"),
  id_numero:  text("id_numero"),
  notas:      text("notas"),
  activo:     boolean("activo").notNull().default(true),
  created_by: text("created_by").references(() => profiles.id, { onDelete: "set null" }),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Sales ─────────────────────────────────────────────────────────────────────
export const ventas = pgTable("ventas", {
  id:              uuid("id").primaryKey().defaultRandom(),
  numero_factura:  text("numero_factura").notNull().unique(),
  fecha:           date("fecha").notNull(),
  cliente_nombre:  text("cliente_nombre"),
  cliente_tel:     text("cliente_tel"),
  subtotal:        numeric("subtotal", { precision: 12, scale: 2 }).notNull().default("0"),
  total:           numeric("total", { precision: 12, scale: 2 }).notNull().default("0"),
  moneda:          text("moneda").notNull().default("CRC"),
  pais:            text("pais").notNull().default("CR"),
  notas:           text("notas"),
  estado:          text("estado").notNull().default("pendiente"),
  tipo:            text("tipo").notNull().default("factura"),
  cliente_id:      uuid("cliente_id").references(() => clientes.id, { onDelete: "set null" }),
  created_by:      text("created_by").references(() => profiles.id, { onDelete: "set null" }),
  created_at:      timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  anulada:         boolean("anulada").notNull().default(false),
  anulada_at:      timestamp("anulada_at", { withTimezone: true }),
  anulada_por:     text("anulada_por").references(() => profiles.id, { onDelete: "set null" }),
  anulada_motivo:  text("anulada_motivo"),
});

export const ventaItems = pgTable("venta_items", {
  id:              uuid("id").primaryKey().defaultRandom(),
  venta_id:        uuid("venta_id").notNull().references(() => ventas.id, { onDelete: "cascade" }),
  item_type:       text("item_type").notNull(),
  item_id:         uuid("item_id"),
  descripcion:     text("descripcion").notNull(),
  cantidad:        numeric("cantidad", { precision: 10, scale: 2 }).notNull(),
  precio_unitario: numeric("precio_unitario", { precision: 12, scale: 2 }).notNull(),
  subtotal:        numeric("subtotal", { precision: 12, scale: 2 }).generatedAlwaysAs(
    sql`cantidad * precio_unitario`
  ),
});

// ── Finance ───────────────────────────────────────────────────────────────────
export const finanzas = pgTable("finanzas", {
  id:          uuid("id").primaryKey().defaultRandom(),
  tipo:        text("tipo").notNull(),
  monto:       numeric("monto", { precision: 12, scale: 2 }).notNull(),
  descripcion: text("descripcion").notNull(),
  categoria:   text("categoria"),
  fecha:       date("fecha").notNull(),
  moneda:      text("moneda").notNull().default("CRC"),
  pais:        text("pais").notNull().default("CR"),
  venta_id:    uuid("venta_id").references(() => ventas.id, { onDelete: "set null" }),
  created_by:  text("created_by").references(() => profiles.id, { onDelete: "set null" }),
  created_at:  timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Personal ──────────────────────────────────────────────────────────────────
export const personal = pgTable("personal", {
  id:         uuid("id").primaryKey().defaultRandom(),
  nombre:     text("nombre").notNull(),
  puesto:     text("puesto").notNull(),
  salario:    numeric("salario", { precision: 12, scale: 2 }).notNull().default("0"),
  pais:       text("pais").notNull().default("CR"),
  moneda:     text("moneda").notNull().default("CRC"),
  activo:     boolean("activo").notNull().default(true),
  created_by: text("created_by").references(() => profiles.id, { onDelete: "set null" }),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const asistencia = pgTable("asistencia", {
  id:          uuid("id").primaryKey().defaultRandom(),
  personal_id: uuid("personal_id").notNull().references(() => personal.id, { onDelete: "cascade" }),
  fecha:       date("fecha").notNull(),
  presente:    boolean("presente").notNull().default(false),
  valor:       numeric("valor", { precision: 3, scale: 1 }).notNull().default("1"),
  notas:       text("notas"),
  created_by:  text("created_by").references(() => profiles.id, { onDelete: "set null" }),
  created_at:  timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Audit log ─────────────────────────────────────────────────────────────────
export const ventaAuditLog = pgTable("venta_audit_log", {
  id:              uuid("id").primaryKey().defaultRandom(),
  venta_id:        uuid("venta_id").notNull().references(() => ventas.id, { onDelete: "cascade" }),
  modificado_por:  text("modificado_por").references(() => profiles.id, { onDelete: "set null" }),
  modificado_at:   timestamp("modificado_at", { withTimezone: true }).notNull().defaultNow(),
  campo:           text("campo").notNull(),
  valor_anterior:  text("valor_anterior"),
  valor_nuevo:     text("valor_nuevo"),
  motivo:          text("motivo"),
});

// ── Contratos ─────────────────────────────────────────────────────────────────
export const contratos = pgTable("contratos", {
  id:                uuid("id").primaryKey().defaultRandom(),
  numero:            text("numero").notNull().unique(),
  cliente_nombre:    text("cliente_nombre").notNull(),
  cliente_id_tipo:   text("cliente_id_tipo"),
  cliente_id_numero: text("cliente_id_numero"),
  descripcion:       text("descripcion").notNull(),
  monto:             numeric("monto", { precision: 12, scale: 2 }).notNull(),
  moneda:            text("moneda").notNull().default("CRC"),
  pais:              text("pais").notNull().default("CR"),
  fecha_inicio:      date("fecha_inicio"),
  fecha_fin:         date("fecha_fin"),
  condiciones:       text("condiciones"),
  estado:            text("estado").notNull().default("borrador"),
  created_by:        text("created_by").references(() => profiles.id, { onDelete: "set null" }),
  created_at:        timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Relations (for db.query API) ─────────────────────────────────────────────
export const ventasRelations = relations(ventas, ({ many }) => ({
  venta_items: many(ventaItems),
}));

export const ventaItemsRelations = relations(ventaItems, ({ one }) => ({
  ventas: one(ventas, { fields: [ventaItems.venta_id], references: [ventas.id] }),
}));

export const ventaAuditLogRelations = relations(ventaAuditLog, ({ one }) => ({
  profiles: one(profiles, { fields: [ventaAuditLog.modificado_por], references: [profiles.id] }),
}));

// ── Views ─────────────────────────────────────────────────────────────────────
export const balanceActual = pgView("balance_actual").as(qb =>
  qb
    .select({
      pais:            finanzas.pais,
      moneda:          finanzas.moneda,
      total_ingresos:  sql<string>`COALESCE(SUM(${finanzas.monto}) FILTER (WHERE ${finanzas.tipo} = 'ingreso'), 0)`,
      total_egresos:   sql<string>`COALESCE(SUM(${finanzas.monto}) FILTER (WHERE ${finanzas.tipo} = 'egreso'), 0)`,
      balance:         sql<string>`COALESCE(SUM(CASE WHEN ${finanzas.tipo} = 'ingreso' THEN ${finanzas.monto} ELSE -${finanzas.monto} END), 0)`,
    })
    .from(finanzas)
    .groupBy(finanzas.pais, finanzas.moneda)
);

// ── Reportes semanales ────────────────────────────────────────────────────────
export const reportesSemanales = pgTable("reportes_semanales", {
  id:                 uuid("id").primaryKey().defaultRandom(),
  week_start:         date("week_start").notNull().unique(),
  week_end:           date("week_end").notNull(),
  num_ventas:         integer("num_ventas").notNull().default(0),
  total_ventas_crc:   numeric("total_ventas_crc",   { precision: 14, scale: 2 }).notNull().default("0"),
  total_ventas_usd:   numeric("total_ventas_usd",   { precision: 14, scale: 2 }).notNull().default("0"),
  num_empleados:      integer("num_empleados").notNull().default(0),
  total_salarios_crc: numeric("total_salarios_crc", { precision: 14, scale: 2 }).notNull().default("0"),
  total_salarios_usd: numeric("total_salarios_usd", { precision: 14, scale: 2 }).notNull().default("0"),
  detalle:            jsonb("detalle").notNull().default({}),
  created_by:         text("created_by").references(() => profiles.id, { onDelete: "set null" }),
  created_at:         timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
