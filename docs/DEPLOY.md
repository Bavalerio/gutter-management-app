# Guía de Despliegue — Control Industrial

## Pre-requisitos

- Cuenta en [GitHub](https://github.com) (gratis)
- Cuenta en [Supabase](https://app.supabase.com) (gratis)
- Cuenta en [Vercel](https://vercel.com) (gratis)
- [Node.js 18+](https://nodejs.org) instalado localmente

---

## Paso 1: Configurar Supabase

1. Entra a https://app.supabase.com → **New Project**
2. Elige nombre: `control-industrial`, región: `South America (São Paulo)` o la más cercana
3. Guarda la contraseña de la base de datos en un lugar seguro
4. Espera 2-3 minutos a que el proyecto se aprovisione

### Aplicar las migraciones

Una vez creado el proyecto:

1. En Supabase → **SQL Editor** → **New query**
2. Copia y pega el contenido de cada archivo en orden:
   - `supabase/migrations/001_auth_setup.sql`
   - `supabase/migrations/002_inventory_tables.sql`
   - `supabase/migrations/003_sales_tables.sql`
   - `supabase/migrations/004_finance_tables.sql`
   - `supabase/migrations/005_rpc_functions.sql`
3. Ejecuta cada uno con **Run** (⌘Enter)

### Crear el primer usuario

1. Supabase → **Authentication** → **Users** → **Invite user**
2. Ingresa el email del administrador
3. El usuario recibirá un email para establecer contraseña

> **Nota**: Para desactivar la confirmación de email (más sencillo para uso interno):
> Authentication → Settings → Email Auth → desmarcar "Enable email confirmations"

### Cargar datos de prueba (opcional)

En SQL Editor ejecuta:
```sql
SELECT seed_dev_data();
```
Esto carga artículos de ejemplo en inventario.

---

## Paso 2: Obtener las credenciales de Supabase

1. Supabase → **Project Settings** → **API**
2. Copia:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon / public key** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role key** → `SUPABASE_SERVICE_ROLE_KEY` (⚠️ mantener secreto)

---

## Paso 3: Subir el código a GitHub

```bash
cd /Users/bvalerio/Developer/claude/control-industrial
git init
git add .
git commit -m "Initial commit: Control Industrial MVP"
git branch -M main
# Crea un repo en GitHub y copia el URL
git remote add origin https://github.com/TU_USUARIO/control-industrial.git
git push -u origin main
```

---

## Paso 4: Desplegar en Vercel

1. Entra a https://vercel.com → **Add New Project**
2. Importa el repositorio `control-industrial` desde GitHub
3. En **Environment Variables** agrega las 3 variables:
   ```
   NEXT_PUBLIC_SUPABASE_URL     = https://xxxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY = eyJh...
   SUPABASE_SERVICE_ROLE_KEY    = eyJh...
   ```
4. Haz clic en **Deploy**
5. Espera ~2 minutos. Vercel entrega una URL tipo `control-industrial-xxx.vercel.app`

### Despliegues futuros

Cada `git push origin main` activa un re-deploy automático en Vercel.

---

## Paso 5: Verificar que funciona

1. Abre la URL de Vercel
2. Debería redirigir a `/login`
3. Ingresa con las credenciales del usuario creado en Supabase
4. Verifica el dashboard, inventario, ventas y finanzas

---

## Resolución de problemas comunes

| Error | Causa | Solución |
|-------|-------|---------|
| "Invalid API key" | Variables de entorno incorrectas | Verificar en Vercel → Settings → Environment Variables |
| "relation does not exist" | Migraciones no aplicadas | Aplicar los 5 archivos SQL en orden |
| Página en blanco / 500 | Error de Next.js | Ver Vercel → Deployments → Functions logs |
| Login loop | Supabase Auth mal configurado | Verificar Site URL en Supabase → Auth → URL Configuration |

### Configurar URL de redirección en Supabase

1. Supabase → **Authentication** → **URL Configuration**
2. **Site URL**: `https://control-industrial-xxx.vercel.app`
3. **Redirect URLs**: agregar `https://control-industrial-xxx.vercel.app/**`

---

## Variables de entorno requeridas

| Variable | Descripción | Dónde obtenerla |
|----------|-------------|-----------------|
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase | Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Llave pública (segura en frontend) | Project Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Llave admin (solo backend, nunca exponer) | Project Settings → API |
