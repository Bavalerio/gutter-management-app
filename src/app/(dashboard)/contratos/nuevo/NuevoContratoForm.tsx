"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export function NuevoContratoForm() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  const [cliente, setCliente] = useState("");
  const [idTipo, setIdTipo] = useState("");
  const [idNumero, setIdNumero] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [monto, setMonto] = useState("");
  const [moneda, setMoneda] = useState("CRC");
  const [pais, setPais] = useState("CR");
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaFin, setFechaFin] = useState("");
  const [condiciones, setCondiciones] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const montoNum = parseFloat(monto);
    if (!cliente.trim()) { toast.error("El nombre del cliente es requerido"); return; }
    if (!descripcion.trim()) { toast.error("La descripción del servicio es requerida"); return; }
    if (isNaN(montoNum) || montoNum <= 0) { toast.error("El monto debe ser mayor a 0"); return; }

    setSaving(true);
    const res = await fetch("/api/contratos", {
      method: "POST",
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
    });
    setSaving(false);

    if (res.ok) {
      toast.success("Contrato creado");
      router.push("/contratos");
      router.refresh();
    } else {
      const j = await res.json();
      toast.error(j.error ?? "Error al crear contrato");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-xl">
      <div className="card p-5 space-y-4">
        <h2 className="font-medium text-gray-700 text-sm">Datos del cliente</h2>
        <div>
          <label className="label">Nombre del cliente *</label>
          <input className="input" value={cliente} onChange={e => setCliente(e.target.value)} placeholder="Juan Pérez" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Tipo de identificación</label>
            <select className="input" value={idTipo} onChange={e => setIdTipo(e.target.value)}>
              <option value="">— Sin ID —</option>
              <option value="cedula">Cédula</option>
              <option value="dimex">DIMEX</option>
              <option value="ruc">RUC</option>
              <option value="pasaporte">Pasaporte</option>
            </select>
          </div>
          <div>
            <label className="label">N.° de identificación</label>
            <input className="input" value={idNumero} onChange={e => setIdNumero(e.target.value)} placeholder="1-2345-6789" />
          </div>
        </div>
      </div>

      <div className="card p-5 space-y-4">
        <h2 className="font-medium text-gray-700 text-sm">Servicio y monto</h2>
        <div>
          <label className="label">Descripción del servicio *</label>
          <textarea
            className="input h-24 resize-none"
            value={descripcion}
            onChange={e => setDescripcion(e.target.value)}
            placeholder="Instalación de techo de zinc calibre 26 en propiedad ubicada en..."
          />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="label">Monto *</label>
            <input
              type="number" min="0" step="0.01"
              className="input"
              value={monto}
              onChange={e => setMonto(e.target.value)}
              placeholder="0.00"
            />
          </div>
          <div>
            <label className="label">Moneda</label>
            <select className="input" value={moneda} onChange={e => setMoneda(e.target.value)}>
              <option value="CRC">CRC (₡)</option>
              <option value="USD">USD ($)</option>
            </select>
          </div>
          <div>
            <label className="label">País</label>
            <select className="input" value={pais} onChange={e => setPais(e.target.value)}>
              <option value="CR">Costa Rica</option>
              <option value="PA">Panamá</option>
            </select>
          </div>
        </div>
        <div>
          <label className="label">Condiciones de pago</label>
          <textarea
            className="input h-16 resize-none"
            value={condiciones}
            onChange={e => setCondiciones(e.target.value)}
            placeholder="50% al inicio, 50% al finalizar el trabajo."
          />
        </div>
      </div>

      <div className="card p-5 space-y-4">
        <h2 className="font-medium text-gray-700 text-sm">Vigencia (opcional)</h2>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Fecha de inicio</label>
            <input type="date" className="input" value={fechaInicio} onChange={e => setFechaInicio(e.target.value)} />
          </div>
          <div>
            <label className="label">Fecha de finalización</label>
            <input type="date" className="input" value={fechaFin} onChange={e => setFechaFin(e.target.value)} />
          </div>
        </div>
      </div>

      <div className="flex gap-3">
        <button type="button" onClick={() => router.back()} className="btn-secondary flex-1">
          Cancelar
        </button>
        <button type="submit" className="btn-primary flex-1" disabled={saving}>
          {saving ? "Creando..." : "Crear contrato"}
        </button>
      </div>
    </form>
  );
}
