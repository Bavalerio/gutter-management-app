"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useSavingAction } from "@/hooks/useSavingAction";
import type { Contrato } from "@/modules/contratos";
import { translateApiError } from "@/lib/error-i18n";

export function ContratoForm({ contrato }: { contrato?: Contrato }) {
  const isEditing = !!contrato;
  const t = useTranslations("contratos");
  const tc = useTranslations("common");
  const tcl = useTranslations("clientes");
  const te = useTranslations("errors");
  const router = useRouter();
  const { saving, run } = useSavingAction();
  const [navigating, setNavigating] = useState(false);

  const [cliente, setCliente] = useState(contrato?.cliente_nombre ?? "");
  const [idTipo, setIdTipo] = useState(contrato?.cliente_id_tipo ?? "");
  const [idNumero, setIdNumero] = useState(contrato?.cliente_id_numero ?? "");
  const [descripcion, setDescripcion] = useState(contrato?.descripcion ?? "");
  const [monto, setMonto] = useState(contrato ? String(contrato.monto) : "");
  const [moneda, setMoneda] = useState(contrato?.moneda ?? "CRC");
  const [pais, setPais] = useState(contrato?.pais ?? "CR");
  const [fechaInicio, setFechaInicio] = useState(contrato?.fecha_inicio ?? "");
  const [fechaFin, setFechaFin] = useState(contrato?.fecha_fin ?? "");
  const [condiciones, setCondiciones] = useState(contrato?.condiciones ?? "");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const montoNum = parseFloat(monto);
    if (!cliente.trim()) { toast.error(t("nombreCliente") + " requerido"); return; }
    if (!descripcion.trim()) { toast.error(t("descripcionServicio") + " requerida"); return; }
    if (isNaN(montoNum) || montoNum <= 0) { toast.error(tc("monto") + " debe ser mayor a 0"); return; }

    try {
      const res = await run(() =>
        fetch(isEditing ? `/api/contratos/${contrato.id}` : "/api/contratos", {
          method: isEditing ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cliente_nombre:    cliente.trim(),
            cliente_id_tipo:   idTipo || undefined,
            cliente_id_numero: idNumero.trim() || undefined,
            descripcion:       descripcion.trim(),
            monto:             montoNum,
            moneda,
            pais,
            fecha_inicio:      fechaInicio || undefined,
            fecha_fin:         fechaFin || undefined,
            condiciones:       condiciones.trim() || undefined,
          }),
        })
      );

      if (res.ok) {
        toast.success(t(isEditing ? "contratoActualizado" : "contratoCreado"));
        setNavigating(true);
        router.push("/contratos");
        router.refresh();
      } else {
        const j = await res.json();
        toast.error(translateApiError(te, j, t(isEditing ? "errorActualizar" : "errorCrear")));
      }
    } catch {
      toast.error(t(isEditing ? "errorActualizar" : "errorCrear"));
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-xl">
      <div className="card p-5 space-y-4">
        <h2 className="font-medium text-gray-700 text-sm">{t("datosCliente")}</h2>
        <div>
          <label className="label">{t("nombreCliente")} *</label>
          <input className="input" value={cliente} onChange={e => setCliente(e.target.value)} placeholder="Juan Pérez" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">{tc("tipo")}</label>
            <select className="input" value={idTipo} onChange={e => setIdTipo(e.target.value)}>
              <option value="">{t("sinId")}</option>
              <option value="cedula">{tcl("cedula")}</option>
              <option value="dimex">{t("dimex")}</option>
              <option value="ruc">{tcl("ruc")}</option>
              <option value="pasaporte">{tcl("pasaporte")}</option>
            </select>
          </div>
          <div>
            <label className="label">{t("idNumero")}</label>
            <input className="input" value={idNumero} onChange={e => setIdNumero(e.target.value)} placeholder="1-2345-6789" />
          </div>
        </div>
      </div>

      <div className="card p-5 space-y-4">
        <h2 className="font-medium text-gray-700 text-sm">{t("servicioMonto")}</h2>
        <div>
          <label className="label">{t("descripcionServicio")} *</label>
          <textarea
            className="input h-24 resize-none"
            value={descripcion}
            onChange={e => setDescripcion(e.target.value)}
            placeholder="Instalación de techo de zinc calibre 26 en propiedad ubicada en..."
          />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="label">{tc("monto")} *</label>
            <input
              type="number" min="0" step="0.01"
              className="input"
              value={monto}
              onChange={e => setMonto(e.target.value)}
              placeholder="0.00"
            />
          </div>
          <div>
            <label className="label">{tc("moneda")}</label>
            <select className="input" value={moneda} onChange={e => setMoneda(e.target.value)}>
              <option value="CRC">CRC (₡)</option>
              <option value="USD">USD ($)</option>
            </select>
          </div>
          <div>
            <label className="label">{tc("pais")}</label>
            <select className="input" value={pais} onChange={e => setPais(e.target.value)}>
              <option value="CR">{tc("costaRica")}</option>
              <option value="PA">{tc("panama")}</option>
            </select>
          </div>
        </div>
        <div>
          <label className="label">{t("condicionesPago")}</label>
          <textarea
            className="input h-16 resize-none"
            value={condiciones}
            onChange={e => setCondiciones(e.target.value)}
            placeholder="50% al inicio, 50% al finalizar el trabajo."
          />
        </div>
      </div>

      <div className="card p-5 space-y-4">
        <h2 className="font-medium text-gray-700 text-sm">{t("vigencia")}</h2>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">{t("fechaInicio")}</label>
            <input type="date" className="input" value={fechaInicio} onChange={e => setFechaInicio(e.target.value)} />
          </div>
          <div>
            <label className="label">{t("fechaFin")}</label>
            <input type="date" className="input" value={fechaFin} onChange={e => setFechaFin(e.target.value)} />
          </div>
        </div>
      </div>

      <div className="flex gap-3">
        <button type="button" onClick={() => router.push("/contratos")} className="btn-secondary flex-1" disabled={saving || navigating}>
          {tc("cancelar")}
        </button>
        <button type="submit" className="btn-primary flex-1 inline-flex items-center justify-center gap-2" disabled={saving || navigating}>
          {(saving || navigating) && <Loader2 size={16} className="animate-spin" />}
          {saving || navigating ? (isEditing ? tc("guardando") : t("creando")) : t(isEditing ? "guardarCambios" : "crearContrato")}
        </button>
      </div>
    </form>
  );
}
