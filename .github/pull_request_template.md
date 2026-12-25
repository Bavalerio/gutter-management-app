## Resumen

## Checklist
- [ ] `npm run typecheck` y `npm test` pasan
- [ ] Si toca `supabase/migrations`: la migración es idempotente (`CREATE OR REPLACE`, `IF NOT EXISTS`) y no rompe filas existentes
- [ ] Si agrega textos de UI: están en `messages/es.json` **y** `messages/en.json`
- [ ] Si toca `vercel.json` o `.github/workflows`: revisado por un admin
- [ ] Dependencias major: se indica qué API cambió y qué se probó
