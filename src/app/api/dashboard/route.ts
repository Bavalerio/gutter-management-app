import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/require-auth";
import { db } from "@/db";
import { sql } from "drizzle-orm";
import { apiError } from "@/lib/api-error";

export async function GET() {
  const user = await requireAuth();
  if (!user || user.role !== "admin") {
    return apiError("UNAUTHORIZED", 401);
  }

  const rows = await db.execute(sql`
    WITH
      inv_laminas AS (
        SELECT COALESCE(SUM(cantidad), 0)::int                              AS total,
               (COUNT(*) FILTER (WHERE cantidad < 10))::int                AS low_stock
        FROM inventory_items WHERE categoria = 'lamina'
      ),
      inv_tornillos AS (
        SELECT COALESCE(SUM(cantidad), 0)::int                              AS total,
               (COUNT(*) FILTER (WHERE cantidad < 50))::int                AS low_stock
        FROM inventory_items WHERE categoria = 'tornillo'
      ),
      inv_duretanes AS (
        SELECT COALESCE(SUM(cantidad), 0)::int                              AS total,
               (COUNT(*) FILTER (WHERE cantidad < 2))::int                 AS low_stock
        FROM inventory_items WHERE categoria = 'duretane'
      ),
      inv_herramientas AS (
        SELECT COALESCE(SUM(cantidad), 0)::int                              AS total,
               (COUNT(*) FILTER (WHERE atributos->>'estado' = 'dañado'))::int AS damaged
        FROM inventory_items WHERE categoria = 'herramienta'
      ),
      inv_canoas AS (
        SELECT COALESCE(SUM(cantidad::numeric), 0)::float8                  AS total,
               (COUNT(*) FILTER (WHERE cantidad::numeric < 5))::int        AS low_stock
        FROM inventory_items WHERE categoria = 'canoa'
      ),
      inv_bajantes AS (
        SELECT COALESCE(SUM(cantidad::numeric), 0)::float8                  AS total,
               (COUNT(*) FILTER (WHERE cantidad::numeric < 5))::int        AS low_stock
        FROM inventory_items WHERE categoria = 'bajante'
      ),
      inv_cumbreras AS (
        SELECT COALESCE(SUM(cantidad::numeric), 0)::float8                  AS total,
               (COUNT(*) FILTER (WHERE cantidad::numeric < 5))::int        AS low_stock
        FROM inventory_items WHERE categoria = 'cumbrera'
      ),
      inv_conos AS (
        SELECT COALESCE(SUM(cantidad::numeric), 0)::float8                  AS total,
               (COUNT(*) FILTER (WHERE cantidad::numeric < 5))::int        AS low_stock
        FROM inventory_items WHERE categoria = 'cono'
      ),
      inv_otros AS (
        SELECT COALESCE(SUM(cantidad::numeric), 0)::float8                  AS total,
               (COUNT(*) FILTER (WHERE cantidad::numeric < 3))::int        AS low_stock
        FROM inventory_items WHERE categoria = 'otro_material'
      ),
      fin AS (
        SELECT
          COALESCE(SUM(monto::numeric) FILTER (WHERE tipo = 'ingreso' AND pais = 'CR' AND moneda = 'CRC'), 0)::float8 AS ingresos_cr,
          COALESCE(SUM(monto::numeric) FILTER (WHERE tipo = 'egreso'  AND pais = 'CR' AND moneda = 'CRC'), 0)::float8 AS egresos_cr,
          COALESCE(SUM(monto::numeric) FILTER (WHERE tipo = 'ingreso' AND pais = 'PA' AND moneda = 'USD'), 0)::float8 AS ingresos_pa,
          COALESCE(SUM(monto::numeric) FILTER (WHERE tipo = 'egreso'  AND pais = 'PA' AND moneda = 'USD'), 0)::float8 AS egresos_pa
        FROM finanzas
      ),
      ventas_count AS (
        SELECT COUNT(*)::int AS num_ventas FROM ventas WHERE anulada = false AND tipo = 'factura'
      ),
      alerts AS (
        SELECT 'lamina'::text AS type, id::text, nombre AS name,
               cantidad::numeric::int AS cantidad, 10 AS threshold
        FROM inventory_items WHERE categoria = 'lamina' AND cantidad < 10
        UNION ALL
        SELECT 'tornillo', id::text, nombre,
               cantidad::numeric::int, 50
        FROM inventory_items WHERE categoria = 'tornillo' AND cantidad < 50
        UNION ALL
        SELECT 'duretane', id::text, nombre, cantidad::numeric::int, 2
        FROM inventory_items WHERE categoria = 'duretane' AND cantidad < 2
        UNION ALL
        SELECT 'canoa', id::text, nombre,
               cantidad::numeric::int, 5
        FROM inventory_items WHERE categoria = 'canoa' AND cantidad::numeric < 5
        UNION ALL
        SELECT 'bajante', id::text, nombre,
               cantidad::numeric::int, 5
        FROM inventory_items WHERE categoria = 'bajante' AND cantidad::numeric < 5
        UNION ALL
        SELECT 'cumbrera', id::text, nombre,
               cantidad::numeric::int, 5
        FROM inventory_items WHERE categoria = 'cumbrera' AND cantidad::numeric < 5
        UNION ALL
        SELECT 'cono', id::text, nombre,
               cantidad::numeric::int, 5
        FROM inventory_items WHERE categoria = 'cono' AND cantidad::numeric < 5
        UNION ALL
        SELECT 'otro_material', id::text, nombre, cantidad::numeric::int, 3
        FROM inventory_items WHERE categoria = 'otro_material' AND cantidad::numeric < 3
      )
    SELECT jsonb_build_object(
      'inventory', jsonb_build_object(
        'laminas',          jsonb_build_object('total', (SELECT total     FROM inv_laminas),     'low_stock', (SELECT low_stock FROM inv_laminas)),
        'tornillos',        jsonb_build_object('total', (SELECT total     FROM inv_tornillos),   'low_stock', (SELECT low_stock FROM inv_tornillos)),
        'duretanes',        jsonb_build_object('total', (SELECT total     FROM inv_duretanes),   'low_stock', (SELECT low_stock FROM inv_duretanes)),
        'herramientas',     jsonb_build_object('total', (SELECT total     FROM inv_herramientas),'damaged',   (SELECT damaged   FROM inv_herramientas)),
        'canoas',           jsonb_build_object('total', (SELECT total     FROM inv_canoas),      'low_stock', (SELECT low_stock FROM inv_canoas)),
        'bajantes',         jsonb_build_object('total', (SELECT total     FROM inv_bajantes),    'low_stock', (SELECT low_stock FROM inv_bajantes)),
        'cumbreras',        jsonb_build_object('total', (SELECT total     FROM inv_cumbreras),   'low_stock', (SELECT low_stock FROM inv_cumbreras)),
        'conos',            jsonb_build_object('total', (SELECT total     FROM inv_conos),       'low_stock', (SELECT low_stock FROM inv_conos)),
        'otros_materiales', jsonb_build_object('total', (SELECT total     FROM inv_otros),       'low_stock', (SELECT low_stock FROM inv_otros))
      ),
      'finance', jsonb_build_object(
        'ingresos_cr',    (SELECT ingresos_cr                    FROM fin),
        'egresos_cr',     (SELECT egresos_cr                     FROM fin),
        'balance_cr_crc', (SELECT ingresos_cr - egresos_cr       FROM fin),
        'ingresos_pa',    (SELECT ingresos_pa                    FROM fin),
        'egresos_pa',     (SELECT egresos_pa                     FROM fin),
        'balance_pa_usd', (SELECT ingresos_pa - egresos_pa       FROM fin)
      ),
      'recent_sales_count', (SELECT num_ventas FROM ventas_count),
      'low_stock_alerts', COALESCE(
        (SELECT jsonb_agg(
           jsonb_build_object(
             'type',      type,
             'id',        id,
             'name',      name,
             'cantidad',  cantidad,
             'threshold', threshold
           )
           ORDER BY cantidad ASC
        ) FROM alerts),
        '[]'::jsonb
      )
    ) AS data
  `);

  return NextResponse.json((rows[0] as { data: unknown }).data);
}
