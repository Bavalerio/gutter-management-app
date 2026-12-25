"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import type { InventoryItemType } from "@/modules/inventory";
import { useSavingAction } from "@/hooks/useSavingAction";
import { IconButton } from "@/components/ui/IconButton";
import { translateApiError } from "@/lib/error-i18n";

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
  const schemas: Record<InventoryItemType, z.ZodObject> = {
    lamina: schemaLamina, tornillo: schemaTornillo, duretane: schemaDuretane,
    herramienta: schemaHerramienta, canoa: schemaPorMetro, bajante: schemaBajante,
    cumbrera: schemaPorMetro, cono: schemaCono, otro_material: schemaOtro,
  };
  return schemas[type];
}

// ── Component ─────────────────────────────────────────────────────────────────

interface Props {
  type: InventoryItemType;
  typeLabel: string;
  initialData?: Record<string, unknown>;
  onClose: () => void;
  onSaved: () => void;
}

export function ItemFormModal({ type, typeLabel, initialData, onClose, onSaved }: Props) {
  const t = useTranslations("inventario");
  const tc = useTranslations("common");
  const te = useTranslations("errors");
  const { saving, run } = useSavingAction();
  const isEditing = !!initialData?.id;

  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(getSchema(type)),
    defaultValues: initialData ?? {},
  });

  async function onSubmit(data: Record<string, unknown>) {
    const method = isEditing ? "PUT" : "POST";
    const body = isEditing ? { type, id: initialData?.id, data } : { type, data };

    try {
      const res = await run(() =>
        fetch("/api/inventory", {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })
      );

      if (res.ok) {
        toast.success(`${typeLabel} ${isEditing ? t("actualizado") : t("creado")}`);
        onSaved();
      } else {
        const j = await res.json();
        toast.error(translateApiError(te, j, tc("errorGuardar")));
      }
    } catch {
      toast.error(tc("errorGuardar"));
    }
  }

  const err = errors as Record<string, { message?: string }>;

  const camposPorMetro = () => (
    <>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">{t("calibre")}</label>
          <input {...register("calibre")} className="input" placeholder="Ej: Cal. 26" />
          {err.calibre && <p className="text-red-500 text-xs mt-1">{err.calibre.message}</p>}
        </div>
        <div>
          <label className="label">{t("tipoPulgadas")}</label>
          <input {...register("tamano_pulgadas")} type="number" step="0.25" className="input" placeholder='Ej: 4"' />
          {err.tamano_pulgadas && <p className="text-red-500 text-xs mt-1">{err.tamano_pulgadas.message}</p>}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">{t("longitudMetros")}</label>
          <input {...register("longitud")} type="number" step="0.01" className="input" />
          {err.longitud && <p className="text-red-500 text-xs mt-1">{err.longitud.message}</p>}
        </div>
        <div>
          <label className="label">{t("precioPorMetro")}</label>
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
            {isEditing ? t("editarItem", { tipo: typeLabel }) : t("agregarItem", { tipo: typeLabel })}
          </h2>
          <IconButton label={tc("cerrar")} side="bottom" onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600" disabled={saving}><X size={18} /></IconButton>
        </div>

        <form onSubmit={handleSubmit(onSubmit as Parameters<typeof handleSubmit>[0])} className="space-y-4">

          {/* ── LÁMINA ── */}
          {type === "lamina" && (
            <>
              <div>
                <label className="label">{t("tipoCalibre")}</label>
                <input {...register("tipo_calibre")} className="input" placeholder="Calibre 26 Zinc-Alum" />
                {err.tipo_calibre && <p className="text-red-500 text-xs mt-1">{err.tipo_calibre.message}</p>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">{t("ancho")} (cm)</label>
                  <select {...register("ancho")} className="input">
                    <option value="91">91 cm</option>
                    <option value="122">122 cm</option>
                  </select>
                </div>
                <div>
                  <label className="label">{t("largo")} (m)</label>
                  <input {...register("largo")} type="number" step="0.01" className="input" />
                  {err.largo && <p className="text-red-500 text-xs mt-1">{err.largo.message}</p>}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">{t("cantidad")}</label>
                  <input {...register("cantidad")} type="number" min="0" className="input" />
                </div>
                <div>
                  <label className="label">{t("precioUnitario")}</label>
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
                  <label className="label">{t("tipo")}</label>
                  <select {...register("tipo")} className="input">
                    <option value="madera">{t("tipoMadera")}</option>
                    <option value="metal">{t("tipoMetal")}</option>
                  </select>
                </div>
                <div>
                  <label className="label">{t("longitudPulg")}</label>
                  <input {...register("longitud")} type="number" step="0.25" className="input" />
                  {err.longitud && <p className="text-red-500 text-xs mt-1">{err.longitud.message}</p>}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">{t("cantidad")}</label>
                  <input {...register("cantidad")} type="number" min="0" className="input" />
                </div>
                <div>
                  <label className="label">{t("precioUnitario")}</label>
                  <input {...register("precio_unitario")} type="number" step="0.01" min="0" className="input" />
                </div>
              </div>
            </>
          )}

          {/* ── DURETANE ── */}
          {type === "duretane" && (
            <>
              <div>
                <label className="label">{t("tipoDesc")}</label>
                <input {...register("tipo")} className="input" placeholder="Duretane Negro 300ml" />
                {err.tipo && <p className="text-red-500 text-xs mt-1">{err.tipo.message}</p>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">{t("cantidad")}</label>
                  <input {...register("cantidad")} type="number" min="0" className="input" />
                </div>
                <div>
                  <label className="label">{t("precioUnitario")}</label>
                  <input {...register("precio_unitario")} type="number" step="0.01" min="0" className="input" />
                </div>
              </div>
            </>
          )}

          {/* ── HERRAMIENTA ── */}
          {type === "herramienta" && (
            <>
              <div>
                <label className="label">{t("nombre")}</label>
                <input {...register("nombre")} className="input" placeholder="Taladro percutor" />
                {err.nombre && <p className="text-red-500 text-xs mt-1">{err.nombre.message}</p>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">{t("estado")}</label>
                  <select {...register("estado")} className="input">
                    <option value="bueno">{t("estadoBueno")}</option>
                    <option value="regular">{t("estadoRegular")}</option>
                    <option value="dañado">{t("estadoDaniado")}</option>
                  </select>
                </div>
                <div>
                  <label className="label">{t("cantidad")}</label>
                  <input {...register("cantidad")} type="number" min="0" className="input" />
                </div>
              </div>
            </>
          )}

          {/* ── CANOA ── */}
          {type === "canoa" && (
            <>
              {camposPorMetro()}
              <div>
                <label className="label">{t("cantidadMetros")}</label>
                <input {...register("cantidad")} type="number" step="0.01" min="0" className="input" />
              </div>
            </>
          )}

          {/* ── BAJANTE ── */}
          {type === "bajante" && (
            <>
              <div>
                <label className="label">{t("tipo")}</label>
                <select {...register("tipo")} className="input">
                  <option value="rectangular">{t("tipoRect")}</option>
                  <option value="circular">{t("tipoCirc")}</option>
                </select>
              </div>
              {camposPorMetro()}
              <div>
                <label className="label">{t("cantidadMetros")}</label>
                <input {...register("cantidad")} type="number" step="0.01" min="0" className="input" />
              </div>
            </>
          )}

          {/* ── CUMBRERA ── */}
          {type === "cumbrera" && (
            <>
              {camposPorMetro()}
              <div>
                <label className="label">{t("cantidadMetros")}</label>
                <input {...register("cantidad")} type="number" step="0.01" min="0" className="input" />
              </div>
            </>
          )}

          {/* ── CONO ── */}
          {type === "cono" && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">{t("longitudMetros")}</label>
                <input {...register("longitud")} type="number" step="0.01" className="input" />
                {err.longitud && <p className="text-red-500 text-xs mt-1">{err.longitud.message}</p>}
              </div>
              <div>
                <label className="label">{t("precioPorMetro")}</label>
                <input {...register("precio_por_metro")} type="number" step="0.01" min="0" className="input" />
              </div>
              <div>
                <label className="label">{t("cantidadDisp")}</label>
                <input {...register("cantidad")} type="number" step="0.01" min="0" className="input" />
              </div>
            </div>
          )}

          {/* ── OTRO MATERIAL ── */}
          {type === "otro_material" && (
            <>
              <div>
                <label className="label">{t("descripcionLabel")}</label>
                <input {...register("descripcion")} className="input" placeholder="Ej: Botaguas 3 pulgadas" />
                {err.descripcion && <p className="text-red-500 text-xs mt-1">{err.descripcion.message}</p>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">{t("calibreOpc")}</label>
                  <input {...register("calibre")} className="input" />
                </div>
                <div>
                  <label className="label">{t("tamanoOpc")}</label>
                  <input {...register("tamano_pulgadas")} type="number" step="0.25" className="input" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">{t("longitudOpc")}</label>
                  <input {...register("longitud")} type="number" step="0.01" className="input" />
                </div>
                <div>
                  <label className="label">{t("precioPorMetro")}</label>
                  <input {...register("precio_por_metro")} type="number" step="0.01" min="0" className="input" />
                </div>
              </div>
              <div>
                <label className="label">{t("cantidad")}</label>
                <input {...register("cantidad")} type="number" step="0.01" min="0" className="input" />
              </div>
            </>
          )}

          {/* ── NOTAS (común) ── */}
          <div>
            <label className="label">{t("notasOpcional")}</label>
            <input {...register("notas")} className="input" />
          </div>

          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1" disabled={saving}>{tc("cancelar")}</button>
            <button type="submit" className="btn-primary flex-1 inline-flex items-center justify-center gap-2" disabled={saving}>
              {saving && <Loader2 size={16} className="animate-spin" />}
              {saving ? tc("guardando") : tc("guardar")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
