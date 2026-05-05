"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { X } from "lucide-react";
import { toast } from "sonner";
import type { InventoryItemType } from "@/modules/inventory";

// ── Schemas ──────────────────────────────────────────────────────────────────

const schemaLamina = z.object({
  tipo_calibre: z.string().min(1, "Requerido"),
  ancho: z.coerce.number().refine(v => v === 91 || v === 122, "Debe ser 91 o 122"),
  largo: z.coerce.number().positive("Debe ser mayor a 0"),
  cantidad: z.coerce.number().int().min(0),
  precio_unitario: z.coerce.number().min(0).optional(),
  notas: z.string().optional(),
});

const schemaTornillo = z.object({
  tipo: z.enum(["madera", "metal"]),
  longitud: z.coerce.number().positive("Debe ser mayor a 0"),
  cantidad: z.coerce.number().int().min(0),
  precio_unitario: z.coerce.number().min(0).optional(),
  notas: z.string().optional(),
});

const schemaDuretane = z.object({
  tipo: z.string().min(1, "Requerido"),
  cantidad: z.coerce.number().int().min(0),
  precio_unitario: z.coerce.number().min(0).optional(),
  notas: z.string().optional(),
});

const schemaHerramienta = z.object({
  nombre: z.string().min(1, "Requerido"),
  estado: z.enum(["bueno", "regular", "dañado"]),
  cantidad: z.coerce.number().int().min(0),
  notas: z.string().optional(),
});

const schemaPorMetro = z.object({
  calibre: z.string().min(1, "Requerido"),
  tamano_pulgadas: z.coerce.number().positive("Debe ser mayor a 0"),
  longitud: z.coerce.number().positive("Debe ser mayor a 0"),
  cantidad: z.coerce.number().min(0),
  precio_por_metro: z.coerce.number().min(0).optional(),
  notas: z.string().optional(),
});

const schemaBajante = schemaPorMetro.extend({
  tipo: z.enum(["rectangular", "circular"]),
});

const schemaCono = z.object({
  longitud: z.coerce.number().positive("Debe ser mayor a 0"),
  cantidad: z.coerce.number().min(0),
  precio_por_metro: z.coerce.number().min(0).optional(),
  notas: z.string().optional(),
});

const schemaOtro = z.object({
  descripcion: z.string().min(1, "Requerido"),
  calibre: z.string().optional(),
  tamano_pulgadas: z.coerce.number().positive().optional(),
  longitud: z.coerce.number().positive().optional(),
  cantidad: z.coerce.number().min(0),
  precio_por_metro: z.coerce.number().min(0).optional(),
  notas: z.string().optional(),
});

function getSchema(type: InventoryItemType) {
  const schemas: Record<InventoryItemType, z.ZodTypeAny> = {
    lamina: schemaLamina, tornillo: schemaTornillo, duretane: schemaDuretane,
    herramienta: schemaHerramienta, canoa: schemaPorMetro, bajante: schemaBajante,
    cumbrera: schemaPorMetro, cono: schemaCono, otro_material: schemaOtro,
  };
  return schemas[type];
}

// ── Labels ───────────────────────────────────────────────────────────────────

export const TYPE_LABELS: Record<InventoryItemType, string> = {
  lamina: "Lámina", tornillo: "Tornillo", duretane: "Duretane", herramienta: "Herramienta",
  canoa: "Canoa", bajante: "Bajante", cumbrera: "Cumbrera", cono: "Cono", otro_material: "Otro material",
};

// ── Component ─────────────────────────────────────────────────────────────────

interface Props {
  type: InventoryItemType;
  initialData?: Record<string, unknown>;
  onClose: () => void;
  onSaved: () => void;
}

export function ItemFormModal({ type, initialData, onClose, onSaved }: Props) {
  const [saving, setSaving] = useState(false);
  const isEditing = !!initialData?.id;

  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(getSchema(type)),
    defaultValues: initialData ?? {},
  });

  async function onSubmit(data: Record<string, unknown>) {
    setSaving(true);
    const method = isEditing ? "PUT" : "POST";
    const body = isEditing ? { type, id: initialData?.id, data } : { type, data };

    const res = await fetch("/api/inventory", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    setSaving(false);
    if (res.ok) {
      toast.success(`${TYPE_LABELS[type]} ${isEditing ? "actualizado" : "creado"}`);
      onSaved();
    } else {
      const j = await res.json();
      toast.error(j.error ?? "Error al guardar");
    }
  }

  const err = errors as Record<string, { message?: string }>;

  // Shared field components
  const CamposPorMetro = () => (
    <>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Calibre</label>
          <input {...register("calibre")} className="input" placeholder="Ej: Cal. 26" />
          {err.calibre && <p className="text-red-500 text-xs mt-1">{err.calibre.message}</p>}
        </div>
        <div>
          <label className="label">Tamaño (pulgadas)</label>
          <input {...register("tamano_pulgadas")} type="number" step="0.25" className="input" placeholder='Ej: 4"' />
          {err.tamano_pulgadas && <p className="text-red-500 text-xs mt-1">{err.tamano_pulgadas.message}</p>}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Longitud (metros)</label>
          <input {...register("longitud")} type="number" step="0.01" className="input" />
          {err.longitud && <p className="text-red-500 text-xs mt-1">{err.longitud.message}</p>}
        </div>
        <div>
          <label className="label">Precio / metro</label>
          <input {...register("precio_por_metro")} type="number" step="0.01" min="0" className="input" />
        </div>
      </div>
    </>
  );

  return (
    <div className="fixed inset-0 bg-black/40 flex items-end md:items-center justify-center z-[60] p-4 pb-20 md:pb-4">
      <div className="card w-full max-w-md p-6 max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-gray-900">
            {isEditing ? "Editar" : "Agregar"} {TYPE_LABELS[type]}
          </h2>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600"><X size={18} /></button>
        </div>

        <form onSubmit={handleSubmit(onSubmit as Parameters<typeof handleSubmit>[0])} className="space-y-4">

          {/* ── LÁMINA ── */}
          {type === "lamina" && (
            <>
              <div>
                <label className="label">Tipo / Calibre</label>
                <input {...register("tipo_calibre")} className="input" placeholder="Calibre 26 Zinc-Alum" />
                {err.tipo_calibre && <p className="text-red-500 text-xs mt-1">{err.tipo_calibre.message}</p>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Ancho (cm)</label>
                  <select {...register("ancho")} className="input">
                    <option value="91">91 cm</option>
                    <option value="122">122 cm</option>
                  </select>
                </div>
                <div>
                  <label className="label">Largo (m)</label>
                  <input {...register("largo")} type="number" step="0.01" className="input" />
                  {err.largo && <p className="text-red-500 text-xs mt-1">{err.largo.message}</p>}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Cantidad</label>
                  <input {...register("cantidad")} type="number" min="0" className="input" />
                </div>
                <div>
                  <label className="label">Precio unitario</label>
                  <input {...register("precio_unitario")} type="number" step="0.01" min="0" className="input" />
                </div>
              </div>
            </>
          )}

          {/* ── TORNILLO ── */}
          {type === "tornillo" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Tipo</label>
                  <select {...register("tipo")} className="input">
                    <option value="madera">Madera</option>
                    <option value="metal">Metal</option>
                  </select>
                </div>
                <div>
                  <label className="label">Longitud (pulg.)</label>
                  <input {...register("longitud")} type="number" step="0.25" className="input" />
                  {err.longitud && <p className="text-red-500 text-xs mt-1">{err.longitud.message}</p>}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Cantidad</label>
                  <input {...register("cantidad")} type="number" min="0" className="input" />
                </div>
                <div>
                  <label className="label">Precio unitario</label>
                  <input {...register("precio_unitario")} type="number" step="0.01" min="0" className="input" />
                </div>
              </div>
            </>
          )}

          {/* ── DURETANE ── */}
          {type === "duretane" && (
            <>
              <div>
                <label className="label">Tipo / Descripción</label>
                <input {...register("tipo")} className="input" placeholder="Duretane Negro 300ml" />
                {err.tipo && <p className="text-red-500 text-xs mt-1">{err.tipo.message}</p>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Cantidad</label>
                  <input {...register("cantidad")} type="number" min="0" className="input" />
                </div>
                <div>
                  <label className="label">Precio unitario</label>
                  <input {...register("precio_unitario")} type="number" step="0.01" min="0" className="input" />
                </div>
              </div>
            </>
          )}

          {/* ── HERRAMIENTA ── */}
          {type === "herramienta" && (
            <>
              <div>
                <label className="label">Nombre</label>
                <input {...register("nombre")} className="input" placeholder="Taladro percutor" />
                {err.nombre && <p className="text-red-500 text-xs mt-1">{err.nombre.message}</p>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Estado</label>
                  <select {...register("estado")} className="input">
                    <option value="bueno">Bueno</option>
                    <option value="regular">Regular</option>
                    <option value="dañado">Dañado</option>
                  </select>
                </div>
                <div>
                  <label className="label">Cantidad</label>
                  <input {...register("cantidad")} type="number" min="0" className="input" />
                </div>
              </div>
            </>
          )}

          {/* ── CANOA ── */}
          {type === "canoa" && (
            <>
              <CamposPorMetro />
              <div>
                <label className="label">Cantidad (metros disponibles)</label>
                <input {...register("cantidad")} type="number" step="0.01" min="0" className="input" />
              </div>
            </>
          )}

          {/* ── BAJANTE ── */}
          {type === "bajante" && (
            <>
              <div>
                <label className="label">Tipo</label>
                <select {...register("tipo")} className="input">
                  <option value="rectangular">Rectangular</option>
                  <option value="circular">Circular</option>
                </select>
              </div>
              <CamposPorMetro />
              <div>
                <label className="label">Cantidad (metros disponibles)</label>
                <input {...register("cantidad")} type="number" step="0.01" min="0" className="input" />
              </div>
            </>
          )}

          {/* ── CUMBRERA ── */}
          {type === "cumbrera" && (
            <>
              <CamposPorMetro />
              <div>
                <label className="label">Cantidad (metros disponibles)</label>
                <input {...register("cantidad")} type="number" step="0.01" min="0" className="input" />
              </div>
            </>
          )}

          {/* ── CONO ── */}
          {type === "cono" && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Longitud (metros)</label>
                <input {...register("longitud")} type="number" step="0.01" className="input" />
                {err.longitud && <p className="text-red-500 text-xs mt-1">{err.longitud.message}</p>}
              </div>
              <div>
                <label className="label">Precio / metro</label>
                <input {...register("precio_por_metro")} type="number" step="0.01" min="0" className="input" />
              </div>
              <div>
                <label className="label">Cantidad disponible</label>
                <input {...register("cantidad")} type="number" step="0.01" min="0" className="input" />
              </div>
            </div>
          )}

          {/* ── OTRO MATERIAL ── */}
          {type === "otro_material" && (
            <>
              <div>
                <label className="label">Descripción</label>
                <input {...register("descripcion")} className="input" placeholder="Ej: Botaguas 3 pulgadas" />
                {err.descripcion && <p className="text-red-500 text-xs mt-1">{err.descripcion.message}</p>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Calibre (opcional)</label>
                  <input {...register("calibre")} className="input" />
                </div>
                <div>
                  <label className="label">Tamaño (pulg., opcional)</label>
                  <input {...register("tamano_pulgadas")} type="number" step="0.25" className="input" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Longitud (m, opcional)</label>
                  <input {...register("longitud")} type="number" step="0.01" className="input" />
                </div>
                <div>
                  <label className="label">Precio / metro</label>
                  <input {...register("precio_por_metro")} type="number" step="0.01" min="0" className="input" />
                </div>
              </div>
              <div>
                <label className="label">Cantidad</label>
                <input {...register("cantidad")} type="number" step="0.01" min="0" className="input" />
              </div>
            </>
          )}

          {/* ── NOTAS (común) ── */}
          <div>
            <label className="label">Notas (opcional)</label>
            <input {...register("notas")} className="input" />
          </div>

          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancelar</button>
            <button type="submit" className="btn-primary flex-1" disabled={saving}>
              {saving ? "Guardando..." : "Guardar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
