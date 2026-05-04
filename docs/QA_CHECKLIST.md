# QA Checklist — Control Industrial

Ejecutar estos casos de prueba después de cada deploy antes de dar acceso a usuarios.

---

## 1. Autenticación

- [ ] Login con credenciales correctas → redirige a dashboard
- [ ] Login con contraseña incorrecta → muestra mensaje de error (NO redirige)
- [ ] Acceder a `/dashboard` sin sesión → redirige a `/login`
- [ ] Acceder a `/inventario` sin sesión → redirige a `/login`
- [ ] Logout → redirige a login, sesión eliminada

---

## 2. Inventario — Láminas

- [ ] Agregar lámina: calibre, ancho 91cm, largo 3.66, cantidad 10, precio 4500 → aparece en tabla
- [ ] Editar cantidad de lámina → tabla actualiza correctamente
- [ ] Eliminar lámina → confirmar, luego desaparece de tabla
- [ ] Lámina con cantidad < 10 → badge "Bajo stock" visible en tabla

---

## 3. Inventario — Tornillos

- [ ] Agregar tornillo tipo madera, longitud 2.5", cantidad 200
- [ ] Tornillo con cantidad < 50 → badge "Bajo stock"
- [ ] Editar cantidad de tornillo

---

## 4. Inventario — Duretanes

- [ ] Agregar duretane con cantidad 1 → badge "Bajo stock" (< 2)
- [ ] Editar tipo de duretane

---

## 5. Inventario — Herramientas

- [ ] Agregar herramienta estado "dañado" → badge rojo visible
- [ ] Cambiar estado de "dañado" a "bueno" → badge cambia
- [ ] Sin badge de bajo stock (herramientas no tienen threshold)

---

## 6. Ventas

- [ ] Nueva venta con 1 lámina: verificar que el stock de esa lámina disminuyó
- [ ] Nueva venta con cliente "Juan Pérez" → aparece en lista de ventas
- [ ] Nueva venta en Panamá con moneda USD → lista muestra $ correctamente
- [ ] Número de factura generado automáticamente (F-2025-XXXX)
- [ ] Intentar venta con cantidad > stock disponible → error claro, sin cambios en DB
- [ ] Venta con tipo "servicio" (sin item_id) → se registra correctamente
- [ ] Total calculado correctamente: suma de (cantidad × precio) de todas las líneas

---

## 7. Finanzas

- [ ] Venta registrada aparece como ingreso en finanzas automáticamente
- [ ] Agregar egreso manual "Combustible ₡15,000" → aparece en lista
- [ ] Balance CR = Suma ingresos CR - Suma egresos CR
- [ ] Balance PA = Suma ingresos PA - Suma egresos PA
- [ ] Ingresos CR y Egresos PA no se mezclan en el balance

---

## 8. Dashboard

- [ ] Alertas de bajo stock visibles si hay artículos con stock < threshold
- [ ] Balance CR y PA se muestran en tarjetas separadas
- [ ] Conteo de ventas correcto
- [ ] Resumen de inventario muestra totales actualizados

---

## 9. Responsive / Mobile (probar en 390px)

- [ ] Barra de navegación inferior visible en móvil
- [ ] Sidebar oculto en móvil, visible en desktop
- [ ] Tablas de inventario con scroll horizontal en móvil
- [ ] Formulario de nueva venta usable con 3+ líneas en 390px
- [ ] Modales de inventario no se cortan en pantalla pequeña

---

## 10. Casos extremos

- [ ] Crear venta sin artículos → error de validación, no envía al servidor
- [ ] Intentar registrar egreso con monto 0 → error de validación
- [ ] Agregar lámina con ancho diferente a 91 o 122 → no permitido por selector
- [ ] Sesión expirada: cookie eliminada → próxima acción redirige a login

---

## Resultado esperado por caso

Todos los casos deben pasar **sin errores de consola** ni estados inconsistentes en la base de datos. Un fallo en el caso 6 (stock insuficiente) debe dejar el inventario y las finanzas **exactamente igual** a antes del intento.
