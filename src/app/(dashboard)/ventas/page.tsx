import Link from "next/link";
import { Plus } from "lucide-react";
import { getSales } from "@/modules/sales";
import { TopBar } from "@/components/layout/TopBar";
import { formatCurrency, formatDate, paisLabel } from "@/lib/utils";

export default async function VentasPage() {
  const ventas = await getSales();

  return (
    <div>
      <TopBar
        title="Ventas"
        action={
          <Link href="/ventas/nueva" className="btn-primary flex items-center gap-2 text-sm">
            <Plus size={16} /> Nueva venta
          </Link>
        }
      />

      {ventas.length === 0 ? (
        <div className="card p-12 text-center text-gray-400 text-sm">
          No hay ventas registradas aún.
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  {["Factura", "Fecha", "Cliente", "País", "Total", "Moneda"].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide bg-gray-50 border-b border-gray-200">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ventas.map(v => (
                  <tr key={v.id} className="hover:bg-gray-50 border-b border-gray-100 cursor-pointer">
                    <td className="px-4 py-3">
                      <Link href={`/ventas/${v.id}`} className="font-mono font-medium text-primary-600 hover:underline">
                        {v.numero_factura}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      <Link href={`/ventas/${v.id}`} className="block">{formatDate(v.fecha)}</Link>
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/ventas/${v.id}`} className="block">{v.cliente_nombre ?? <span className="text-gray-400">—</span>}</Link>
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      <Link href={`/ventas/${v.id}`} className="block">{paisLabel(v.pais)}</Link>
                    </td>
                    <td className="px-4 py-3 font-semibold text-gray-900">
                      <Link href={`/ventas/${v.id}`} className="block">{formatCurrency(v.total, v.moneda)}</Link>
                    </td>
                    <td className="px-4 py-3">
                      <span className="badge-success">{v.moneda}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
