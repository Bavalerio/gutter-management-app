-- ============================================================
-- SEED DATA — Control Industrial (local dev)
-- ============================================================

-- ── Profiles (Clerk user IDs) ─────────────────────────────────
-- These must exist before any table that has created_by/updated_by → profiles(id)
INSERT INTO profiles (id, full_name, role) VALUES
  ('user_3DGXZYSCsj1k461EfLlZNFoU7D2', 'Brayan Valerio', 'admin'),
  ('user_3DHxcwzIiHxrS65nHufUpVwolGu',  'Brayan Valerio (prod)', 'admin')
ON CONFLICT (id) DO NOTHING;

-- ── Personal ─────────────────────────────────────────────────
INSERT INTO personal (id, nombre, puesto, salario, pais, moneda, activo) VALUES
  ('a1b2c3d4-0001-0001-0001-000000000001', 'Carlos Méndez',    'Instalador',        350000, 'CR', 'CRC', true),
  ('a1b2c3d4-0001-0001-0001-000000000002', 'Luis Vargas',       'Instalador',        325000, 'CR', 'CRC', true),
  ('a1b2c3d4-0001-0001-0001-000000000003', 'Marco Rodríguez',   'Oficial de taller', 300000, 'CR', 'CRC', true),
  ('a1b2c3d4-0001-0001-0001-000000000004', 'Ana Jiménez',       'Administración',    400000, 'CR', 'CRC', true),
  ('a1b2c3d4-0001-0001-0001-000000000005', 'Roberto Ureña',     'Instalador',        120,    'PA', 'USD', true);

-- ── Asistencia esta semana (lun-sáb) ─────────────────────────
INSERT INTO asistencia (personal_id, fecha, presente, valor) VALUES
  -- Carlos: semana completa
  ('a1b2c3d4-0001-0001-0001-000000000001', '2026-05-04', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000001', '2026-05-05', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000001', '2026-05-06', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000001', '2026-05-07', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000001', '2026-05-08', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000001', '2026-05-09', true,  1),
  -- Luis: faltó jueves, medio día viernes
  ('a1b2c3d4-0001-0001-0001-000000000002', '2026-05-04', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000002', '2026-05-05', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000002', '2026-05-06', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000002', '2026-05-07', false, 0),
  ('a1b2c3d4-0001-0001-0001-000000000002', '2026-05-08', true,  0.5),
  -- Marco: semana completa
  ('a1b2c3d4-0001-0001-0001-000000000003', '2026-05-04', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000003', '2026-05-05', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000003', '2026-05-06', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000003', '2026-05-07', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000003', '2026-05-08', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000003', '2026-05-09', true,  1),
  -- Ana: semana completa
  ('a1b2c3d4-0001-0001-0001-000000000004', '2026-05-04', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000004', '2026-05-05', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000004', '2026-05-06', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000004', '2026-05-07', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000004', '2026-05-08', true,  1),
  -- Roberto (PA): semana completa
  ('a1b2c3d4-0001-0001-0001-000000000005', '2026-05-04', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000005', '2026-05-05', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000005', '2026-05-06', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000005', '2026-05-07', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000005', '2026-05-08', true,  1);

-- ── Clientes ─────────────────────────────────────────────────
INSERT INTO clientes (id, nombre, telefono, email, pais, id_tipo, id_numero, activo) VALUES
  ('b1b2c3d4-0002-0002-0002-000000000001', 'Constructora Herrera S.A.',    '8888-1111', 'contacto@herrera.cr',   'CR', 'cedula_juridica', '3-101-123456', true),
  ('b1b2c3d4-0002-0002-0002-000000000002', 'Jorge Villalobos',             '7777-2222', 'jvillalobos@gmail.com', 'CR', 'cedula',          '1-0543-0678',  true),
  ('b1b2c3d4-0002-0002-0002-000000000003', 'Residencial Las Palmas',       '6666-3333', null,                    'CR', 'cedula_juridica', '3-102-654321', true),
  ('b1b2c3d4-0002-0002-0002-000000000004', 'Pedro González (Panamá)',      '+507 6123-4567', 'pgonzalez@pa.com', 'PA', 'cedula',          '8-123-456',    true),
  ('b1b2c3d4-0002-0002-0002-000000000005', 'Inversiones Del Rey S.A.',     '+507 6234-5678', null,               'PA', 'RUC',             '155709874-2-2017', true);

-- ── Inventario (tabla unificada) ──────────────────────────────
INSERT INTO inventory_items (id, categoria, nombre, cantidad, precio, atributos) VALUES
  -- Láminas
  ('d1000000-0000-0000-0000-000000000001', 'lamina', 'Zinc 26 91cm x 3.05m',     45, 8500,  '{"tipo_calibre":"Zinc 26",    "ancho":91,  "largo":3.05}'),
  ('d1000000-0000-0000-0000-000000000002', 'lamina', 'Zinc 26 91cm x 6.10m',     20, 16500, '{"tipo_calibre":"Zinc 26",    "ancho":91,  "largo":6.10}'),
  ('d1000000-0000-0000-0000-000000000003', 'lamina', 'Zinc 28 122cm x 3.05m',    30, 7200,  '{"tipo_calibre":"Zinc 28",    "ancho":122, "largo":3.05}'),
  ('d1000000-0000-0000-0000-000000000004', 'lamina', 'Aluzinc 26 91cm x 3.05m',  15, 11000, '{"tipo_calibre":"Aluzinc 26", "ancho":91,  "largo":3.05}'),
  ('d1000000-0000-0000-0000-000000000005', 'lamina', 'Aluzinc 26 91cm x 6.10m',  8,  21500, '{"tipo_calibre":"Aluzinc 26", "ancho":91,  "largo":6.10}'),
  ('d1000000-0000-0000-0000-000000000006', 'lamina', 'Zinc 30 91cm x 3.05m',     5,  6800,  '{"tipo_calibre":"Zinc 30",    "ancho":91,  "largo":3.05}'),
  -- Tornillos
  ('d1000000-0000-0000-0000-000000000007', 'tornillo', 'Tornillo metal 1.5"',    2000, 45,  '{"tipo":"metal",  "longitud":1.5}'),
  ('d1000000-0000-0000-0000-000000000008', 'tornillo', 'Tornillo metal 2.0"',    1500, 55,  '{"tipo":"metal",  "longitud":2.0}'),
  ('d1000000-0000-0000-0000-000000000009', 'tornillo', 'Tornillo madera 1.5"',    800, 120, '{"tipo":"madera", "longitud":1.5}'),
  ('d1000000-0000-0000-0000-000000000010', 'tornillo', 'Tornillo madera 2.0"',    500, 145, '{"tipo":"madera", "longitud":2.0}'),
  -- Duretanes
  ('d1000000-0000-0000-0000-000000000011', 'duretane', 'Duretán negro 8 onzas',   15, 3500, '{"tipo":"Duretán negro 8 onzas"}'),
  ('d1000000-0000-0000-0000-000000000012', 'duretane', 'Duretán aluminio 8 onzas', 8, 4200, '{"tipo":"Duretán aluminio 8 onzas"}'),
  ('d1000000-0000-0000-0000-000000000013', 'duretane', 'Duretán blanco 8 onzas',   3, 3700, '{"tipo":"Duretán blanco 8 onzas"}'),
  -- Herramientas
  ('d1000000-0000-0000-0000-000000000014', 'herramienta', 'Taladro inalámbrico Dewalt',  3, null, '{"estado":"bueno"}'),
  ('d1000000-0000-0000-0000-000000000015', 'herramienta', 'Amoladora angular 4.5"',      2, null, '{"estado":"bueno"}'),
  ('d1000000-0000-0000-0000-000000000016', 'herramienta', 'Cortadora de lámina manual',  4, null, '{"estado":"bueno"}'),
  ('d1000000-0000-0000-0000-000000000017', 'herramienta', 'Escalera extensión 20 pies',  2, null, '{"estado":"bueno"}'),
  ('d1000000-0000-0000-0000-000000000018', 'herramienta', 'Compresor de aire portátil',  1, null, '{"estado":"dañado"}'),
  ('d1000000-0000-0000-0000-000000000019', 'herramienta', 'Tijera de hojalatero',        6, null, '{"estado":"bueno"}'),
  -- Canoas
  ('d1000000-0000-0000-0000-000000000020', 'canoa', 'Canoa 26 4"',  20, 4500, '{"calibre":"26", "tamano_pulgadas":4, "longitud":3.0}'),
  ('d1000000-0000-0000-0000-000000000021', 'canoa', 'Canoa 26 6"',  12, 5800, '{"calibre":"26", "tamano_pulgadas":6, "longitud":3.0}'),
  ('d1000000-0000-0000-0000-000000000022', 'canoa', 'Canoa 28 4"',   8, 4000, '{"calibre":"28", "tamano_pulgadas":4, "longitud":3.0}'),
  -- Bajantes
  ('d1000000-0000-0000-0000-000000000023', 'bajante', 'Bajante rectangular 26 3"', 15, 3800, '{"tipo":"rectangular", "calibre":"26", "tamano_pulgadas":3, "longitud":3.0}'),
  ('d1000000-0000-0000-0000-000000000024', 'bajante', 'Bajante circular 26 3"',    10, 3500, '{"tipo":"circular",    "calibre":"26", "tamano_pulgadas":3, "longitud":3.0}'),
  ('d1000000-0000-0000-0000-000000000025', 'bajante', 'Bajante rectangular 28 4"',  6, 4200, '{"tipo":"rectangular", "calibre":"28", "tamano_pulgadas":4, "longitud":3.0}'),
  -- Cumbreras
  ('d1000000-0000-0000-0000-000000000026', 'cumbrera', 'Cumbrera 26 8"',  18, 5200, '{"calibre":"26", "tamano_pulgadas":8,  "longitud":3.0}'),
  ('d1000000-0000-0000-0000-000000000027', 'cumbrera', 'Cumbrera 26 10"', 10, 6100, '{"calibre":"26", "tamano_pulgadas":10, "longitud":3.0}'),
  ('d1000000-0000-0000-0000-000000000028', 'cumbrera', 'Cumbrera 28 8"',   5, 4800, '{"calibre":"28", "tamano_pulgadas":8,  "longitud":3.0}'),
  -- Conos
  ('d1000000-0000-0000-0000-000000000029', 'cono', 'Cono 0.3m', 25, 2800, '{"longitud":0.3}'),
  ('d1000000-0000-0000-0000-000000000030', 'cono', 'Cono 0.5m', 12, 4200, '{"longitud":0.5}'),
  -- Otros materiales
  ('d1000000-0000-0000-0000-000000000031', 'otro_material', 'Canal para techo estilo colonial', 14, 4800, '{"calibre":"26", "longitud":3.0}'),
  ('d1000000-0000-0000-0000-000000000032', 'otro_material', 'Tapajuntas plano',                 20, 2500, '{"calibre":"28", "longitud":3.0}'),
  ('d1000000-0000-0000-0000-000000000033', 'otro_material', 'Perfil omega para fijación',       30, 1800, '{"longitud":6.0}');

-- ── Ventas ───────────────────────────────────────────────────
INSERT INTO ventas (id, numero_factura, fecha, cliente_nombre, cliente_tel, subtotal, total, moneda, pais, estado, tipo, cliente_id) VALUES
  ('c1c2c3c4-0003-0003-0003-000000000001', 'F-2026-001', '2026-04-10', 'Constructora Herrera S.A.', '8888-1111', 485000, 485000, 'CRC', 'CR', 'pagada',    'factura',  'b1b2c3d4-0002-0002-0002-000000000001'),
  ('c1c2c3c4-0003-0003-0003-000000000002', 'F-2026-002', '2026-04-15', 'Jorge Villalobos',          '7777-2222', 127500, 127500, 'CRC', 'CR', 'pendiente', 'factura',  'b1b2c3d4-0002-0002-0002-000000000002'),
  ('c1c2c3c4-0003-0003-0003-000000000003', 'F-2026-003', '2026-04-18', 'Residencial Las Palmas',    '6666-3333', 920000, 920000, 'CRC', 'CR', 'abono',     'factura',  'b1b2c3d4-0002-0002-0002-000000000003'),
  ('c1c2c3c4-0003-0003-0003-000000000004', 'F-2026-004', '2026-04-22', 'Pedro González',            '+507 6123-4567', 850, 850, 'USD', 'PA', 'pagada',    'factura',  'b1b2c3d4-0002-0002-0002-000000000004'),
  ('c1c2c3c4-0003-0003-0003-000000000005', 'F-2026-005', '2026-04-28', 'Inversiones Del Rey S.A.',  '+507 6234-5678', 2400, 2400, 'USD', 'PA', 'pendiente', 'factura',  'b1b2c3d4-0002-0002-0002-000000000005'),
  ('c1c2c3c4-0003-0003-0003-000000000006', 'PF-2026-001','2026-05-02', 'Constructora Herrera S.A.', '8888-1111', 640000, 640000, 'CRC', 'CR', 'pendiente', 'proforma', 'b1b2c3d4-0002-0002-0002-000000000001');

-- ── Venta Items ──────────────────────────────────────────────
INSERT INTO venta_items (venta_id, item_type, item_id, descripcion, cantidad, precio_unitario) VALUES
  -- F-2026-001
  ('c1c2c3c4-0003-0003-0003-000000000001', 'lamina',    'd1000000-0000-0000-0000-000000000002', 'Lámina Zinc 26 / 91cm / 6.10m',       10, 16500),
  ('c1c2c3c4-0003-0003-0003-000000000001', 'tornillo',  'd1000000-0000-0000-0000-000000000007', 'Tornillo metal 1.5"',                200,    45),
  ('c1c2c3c4-0003-0003-0003-000000000001', 'servicio',  null,                                   'Mano de obra instalación techo',       1, 150000),
  -- F-2026-002
  ('c1c2c3c4-0003-0003-0003-000000000002', 'lamina',    'd1000000-0000-0000-0000-000000000001', 'Lámina Zinc 26 / 91cm / 3.05m',        5,  8500),
  ('c1c2c3c4-0003-0003-0003-000000000002', 'duretane',  'd1000000-0000-0000-0000-000000000011', 'Duretán negro 8 onzas',                2,  3500),
  ('c1c2c3c4-0003-0003-0003-000000000002', 'servicio',  null,                                   'Mano de obra reparación',              1,  89000),
  -- F-2026-003
  ('c1c2c3c4-0003-0003-0003-000000000003', 'lamina',    'd1000000-0000-0000-0000-000000000005', 'Lámina Aluzinc 26 / 91cm / 6.10m',   20, 21500),
  ('c1c2c3c4-0003-0003-0003-000000000003', 'canoa',     'd1000000-0000-0000-0000-000000000020', 'Canoa calibre 26 / 4" / 3m',          8,  4500),
  ('c1c2c3c4-0003-0003-0003-000000000003', 'bajante',   'd1000000-0000-0000-0000-000000000023', 'Bajante rectangular calibre 26 / 3"',  6,  3800),
  ('c1c2c3c4-0003-0003-0003-000000000003', 'servicio',  null,                                   'Instalación completa con materiales',  1, 340000),
  -- F-2026-004
  ('c1c2c3c4-0003-0003-0003-000000000004', 'lamina',    'd1000000-0000-0000-0000-000000000001', 'Zinc sheet 26 gauge / 91cm',           5,     85),
  ('c1c2c3c4-0003-0003-0003-000000000004', 'servicio',  null,                                   'Installation labor',                   1,    425),
  -- F-2026-005
  ('c1c2c3c4-0003-0003-0003-000000000005', 'lamina',    'd1000000-0000-0000-0000-000000000004', 'Aluzinc sheet 26 gauge / 91cm',       10,    110),
  ('c1c2c3c4-0003-0003-0003-000000000005', 'canoa',     'd1000000-0000-0000-0000-000000000020', 'Gutter 4" calibre 26',                 6,     48),
  ('c1c2c3c4-0003-0003-0003-000000000005', 'servicio',  null,                                   'Full roof installation',               1,   1312),
  -- PF-2026-001
  ('c1c2c3c4-0003-0003-0003-000000000006', 'lamina',    'd1000000-0000-0000-0000-000000000001', 'Lámina Zinc 26 / 91cm / 3.05m',       20,  8500),
  ('c1c2c3c4-0003-0003-0003-000000000006', 'cumbrera',  'd1000000-0000-0000-0000-000000000026', 'Cumbrera calibre 26 / 8" / 3m',        6,  5200),
  ('c1c2c3c4-0003-0003-0003-000000000006', 'servicio',  null,                                   'Mano de obra e instalación',           1, 278000);

-- ── Finanzas ─────────────────────────────────────────────────
INSERT INTO finanzas (tipo, monto, descripcion, categoria, fecha, moneda, pais) VALUES
  ('ingreso', 485000, 'Cobro factura F-2026-001',        'ventas',       '2026-04-10', 'CRC', 'CR'),
  ('ingreso', 920000, 'Abono 50% factura F-2026-003',    'ventas',       '2026-04-22', 'CRC', 'CR'),
  ('ingreso', 850,    'Cobro factura F-2026-004',        'ventas',       '2026-04-22', 'USD', 'PA'),
  ('egreso',  250000, 'Compra láminas Zinc 26 x30',      'materiales',   '2026-04-12', 'CRC', 'CR'),
  ('egreso',  85000,  'Compra tornillos y duretanes',    'materiales',   '2026-04-14', 'CRC', 'CR'),
  ('egreso',  1350000,'Planilla quincena 1 — abril',     'planilla',     '2026-04-15', 'CRC', 'CR'),
  ('egreso',  360,    'Planilla quincenal Roberto',      'planilla',     '2026-04-15', 'USD', 'PA'),
  ('egreso',  45000,  'Combustible y transporte',        'operativos',   '2026-04-20', 'CRC', 'CR'),
  ('egreso',  120000, 'Herramientas y equipos',          'equipos',      '2026-04-25', 'CRC', 'CR'),
  ('ingreso', 127500, 'Cobro factura F-2026-002',        'ventas',       '2026-04-30', 'CRC', 'CR');

-- ── Contratos ────────────────────────────────────────────────
INSERT INTO contratos (numero, cliente_nombre, cliente_id_tipo, cliente_id_numero, descripcion, monto, moneda, pais, fecha_inicio, fecha_fin, estado) VALUES
  ('CONT-2026-001', 'Constructora Herrera S.A.', 'cedula_juridica', '3-101-123456',
   'Instalación de techo en bodega industrial — 400 m². Incluye lámina aluzinc calibre 26, canoas, bajantes y mano de obra completa.',
   3500000, 'CRC', 'CR', '2026-05-10', '2026-06-10', 'firmado'),
  ('CONT-2026-002', 'Inversiones Del Rey S.A.', 'RUC', '155709874-2-2017',
   'Remodelación de cubierta de techo — edificio comercial 200 m². Material zinc calibre 26 más mano de obra.',
   4800, 'USD', 'PA', '2026-05-15', '2026-06-15', 'borrador');

-- The ventas above use fixed document numbers, so move the sequences past them; otherwise the first
-- sale created through the app would try to reuse F-2026-001 / PF-2026-001 and fail on the unique key.
SELECT setval('public.factura_seq',
              GREATEST(COALESCE((SELECT MAX(substring(numero_factura FROM '[0-9]+$')::int)
                                 FROM public.ventas WHERE numero_factura LIKE 'F-%'), 0), 1),
              EXISTS (SELECT 1 FROM public.ventas WHERE numero_factura LIKE 'F-%'));
SELECT setval('public.proforma_seq',
              GREATEST(COALESCE((SELECT MAX(substring(numero_factura FROM '[0-9]+$')::int)
                                 FROM public.ventas WHERE numero_factura LIKE 'PF-%'), 0), 1),
              EXISTS (SELECT 1 FROM public.ventas WHERE numero_factura LIKE 'PF-%'));
