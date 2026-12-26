-- READ-ONLY. Lists sales and ledger rows whose `fecha` differs from the local calendar date of their
-- `created_at` in the record's own country (CR = America/Costa_Rica UTC-6, PA = America/Panama UTC-5).
-- Before the business-date fix, rows created after 18:00 (CR) / 19:00 (PA) were saved with tomorrow's date.
--
-- Start with `dias_de_diferencia = 1`: that is the signature of this bug (saved date one day ahead).
-- A difference is NOT always an error: `fecha` can be chosen by hand (e.g. a ledger entry for last week),
-- and an invoice's ledger row takes its date from the sale. Review the list and decide row by row; this script
-- changes nothing and does not depend on the migration (the timezone is inlined).

WITH rows AS (
  SELECT 'ventas'::text AS tabla, v.id, v.numero_factura AS referencia, v.pais, v.fecha, v.created_at,
         (v.created_at AT TIME ZONE CASE v.pais WHEN 'PA' THEN 'America/Panama' ELSE 'America/Costa_Rica' END)::date AS fecha_local
  FROM public.ventas v
  UNION ALL
  SELECT 'finanzas', f.id, f.descripcion, f.pais, f.fecha, f.created_at,
         (f.created_at AT TIME ZONE CASE f.pais WHEN 'PA' THEN 'America/Panama' ELSE 'America/Costa_Rica' END)::date
  FROM public.finanzas f
)
SELECT tabla, referencia, pais,
       fecha                      AS fecha_guardada,
       fecha_local                AS fecha_local_de_created_at,
       (fecha - fecha_local)      AS dias_de_diferencia,
       created_at                 AS creado_utc,
       id
FROM rows
WHERE fecha <> fecha_local
ORDER BY created_at DESC, tabla;

-- Summary by table and difference, to see the size of the problem first:
-- SELECT tabla, (fecha - fecha_local) AS dias, count(*) FROM rows WHERE fecha <> fecha_local GROUP BY 1, 2 ORDER BY 1, 2;
