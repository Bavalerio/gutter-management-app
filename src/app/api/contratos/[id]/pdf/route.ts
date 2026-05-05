import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import type { DocumentProps } from "@react-pdf/renderer";
import { requireAuth } from "@/lib/require-auth";
import { getContratoById } from "@/modules/contratos";
import { ContratoPDF } from "@/components/pdf/ContratoPDF";
import React from "react";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { id } = await params;
  const contrato = await getContratoById(id);
  if (!contrato) return NextResponse.json({ error: "No encontrado" }, { status: 404 });

  const element = React.createElement(
    ContratoPDF,
    { contrato },
  ) as unknown as React.ReactElement<DocumentProps>;

  const buffer = await renderToBuffer(element);
  const bytes = new Uint8Array(buffer);

  return new NextResponse(bytes, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="contrato-${contrato.numero}.pdf"`,
    },
  });
}
