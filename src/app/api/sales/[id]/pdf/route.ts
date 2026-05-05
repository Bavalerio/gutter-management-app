import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import type { DocumentProps } from "@react-pdf/renderer";
import { requireAuth } from "@/lib/require-auth";
import { getSaleById } from "@/modules/sales";
import { FacturaPDF } from "@/components/pdf/FacturaPDF";
import React from "react";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { id } = await params;
  const venta = await getSaleById(id);
  if (!venta) return NextResponse.json({ error: "No encontrada" }, { status: 404 });
  if (!venta.venta_items) return NextResponse.json({ error: "Sin items" }, { status: 500 });

  const element = React.createElement(
    FacturaPDF,
    { venta: venta as Parameters<typeof FacturaPDF>[0]["venta"] },
  ) as unknown as React.ReactElement<DocumentProps>;

  const buffer = await renderToBuffer(element);
  const bytes = new Uint8Array(buffer);

  const filename = `${venta.tipo === "proforma" ? "proforma" : "factura"}-${venta.numero_factura}.pdf`;

  return new NextResponse(bytes, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
