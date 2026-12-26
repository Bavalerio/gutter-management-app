import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import type { Contrato } from "@/modules/contratos/types";
import { BUSINESS_TIMEZONES, DEFAULT_COUNTRY, type BusinessCountry } from "@/lib/business-date";

const styles = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    fontSize: 10,
    paddingTop: 50,
    paddingBottom: 60,
    paddingHorizontal: 50,
    color: "#1a1a1a",
    lineHeight: 1.5,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 30,
    borderBottomWidth: 2,
    borderBottomColor: "#1d4ed8",
    paddingBottom: 16,
  },
  company: { gap: 2 },
  companyName: { fontSize: 16, fontFamily: "Helvetica-Bold", color: "#1d4ed8" },
  companySubtitle: { fontSize: 9, color: "#6b7280" },
  docInfo: { alignItems: "flex-end", gap: 2 },
  docTitle: { fontSize: 13, fontFamily: "Helvetica-Bold", color: "#111827" },
  docNumber: { fontSize: 10, color: "#374151" },
  docDate: { fontSize: 9, color: "#6b7280" },
  title: {
    fontSize: 14,
    fontFamily: "Helvetica-Bold",
    textAlign: "center",
    color: "#111827",
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: "#1d4ed8",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 8,
    marginTop: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#dbeafe",
    paddingBottom: 3,
  },
  row: { flexDirection: "row", marginBottom: 4 },
  label: { fontSize: 9, color: "#6b7280", width: 100 },
  value: { fontSize: 10, color: "#111827", flex: 1 },
  bodyText: {
    fontSize: 9,
    color: "#374151",
    marginBottom: 6,
    textAlign: "justify",
  },
  clauseTitle: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: "#111827",
    marginTop: 10,
    marginBottom: 4,
  },
  signature: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 50,
  },
  sigBox: { width: "40%", alignItems: "center", gap: 4 },
  sigLine: { borderTopWidth: 1, borderTopColor: "#374151", width: "100%", marginBottom: 4 },
  sigLabel: { fontSize: 9, color: "#6b7280" },
  footer: {
    position: "absolute",
    bottom: 30,
    left: 50,
    right: 50,
    borderTopWidth: 1,
    borderTopColor: "#e5e7eb",
    paddingTop: 8,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  footerText: { fontSize: 8, color: "#9ca3af" },
});

function formatMoney(amount: number, moneda: string): string {
  if (moneda === "CRC") {
    return `₡${amount.toLocaleString("es-CR", { minimumFractionDigits: 0 })}`;
  }
  return `$${amount.toFixed(2)}`;
}

const LEGAL_CR = `El presente contrato se rige por las disposiciones del Código Civil de la República de Costa Rica (Ley N.° 63) y el Código de Comercio (Ley N.° 3284) en lo que corresponda. Ambas partes acuerdan someterse a la jurisdicción de los tribunales ordinarios de la República de Costa Rica para la resolución de cualquier controversia que se derive del presente acuerdo.`;

const LEGAL_PA = `El presente contrato se rige por las disposiciones del Código Civil de la República de Panamá y la Ley 45 de 2007 sobre protección al consumidor, en lo que corresponda. Ambas partes acuerdan someterse a la jurisdicción de los tribunales ordinarios de la República de Panamá para la resolución de cualquier controversia que se derive del presente acuerdo.`;

interface Props {
  contrato: Contrato;
}

export function ContratoPDF({ contrato }: Props) {
  const paisLabel = contrato.pais === "CR" ? "Costa Rica" : "Panamá";
  const legalText = contrato.pais === "CR" ? LEGAL_CR : LEGAL_PA;
  // Issue date on the contract's country calendar (the server clock is UTC, a day ahead after 6 p.m. in Costa Rica).
  const fechaEmision = new Date(contrato.created_at).toLocaleDateString("es-CR", {
    year: "numeric", month: "long", day: "numeric",
    timeZone: BUSINESS_TIMEZONES[contrato.pais as BusinessCountry] ?? BUSINESS_TIMEZONES[DEFAULT_COUNTRY],
  });

  const idTipoLabel: Record<string, string> = {
    cedula: "Cédula", ruc: "RUC", pasaporte: "Pasaporte", dimex: "DIMEX",
  };

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.company}>
            <Text style={styles.companyName}>DS Valerio</Text>
            <Text style={styles.companySubtitle}>Control Industrial</Text>
            <Text style={styles.companySubtitle}>{paisLabel}</Text>
          </View>
          <View style={styles.docInfo}>
            <Text style={styles.docTitle}>Contrato de Servicios</Text>
            <Text style={styles.docNumber}>{contrato.numero}</Text>
            <Text style={styles.docDate}>Emitido: {fechaEmision}</Text>
          </View>
        </View>

        {/* Partes */}
        <Text style={styles.sectionTitle}>Partes Contratantes</Text>

        <Text style={styles.clauseTitle}>Proveedor</Text>
        <View style={styles.row}>
          <Text style={styles.label}>Empresa</Text>
          <Text style={styles.value}>DS Valerio — Desarrollo Industrial Valerio</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>País</Text>
          <Text style={styles.value}>{paisLabel}</Text>
        </View>

        <Text style={styles.clauseTitle}>Cliente</Text>
        <View style={styles.row}>
          <Text style={styles.label}>Nombre</Text>
          <Text style={styles.value}>{contrato.cliente_nombre}</Text>
        </View>
        {contrato.cliente_id_tipo && contrato.cliente_id_numero && (
          <View style={styles.row}>
            <Text style={styles.label}>{idTipoLabel[contrato.cliente_id_tipo] ?? contrato.cliente_id_tipo}</Text>
            <Text style={styles.value}>{contrato.cliente_id_numero}</Text>
          </View>
        )}

        {/* Objeto del contrato */}
        <Text style={styles.sectionTitle}>Objeto del Contrato</Text>
        <Text style={styles.bodyText}>{contrato.descripcion}</Text>

        {/* Vigencia */}
        {(contrato.fecha_inicio || contrato.fecha_fin) && (
          <>
            <Text style={styles.sectionTitle}>Vigencia</Text>
            {contrato.fecha_inicio && (
              <View style={styles.row}>
                <Text style={styles.label}>Inicio</Text>
                <Text style={styles.value}>{contrato.fecha_inicio}</Text>
              </View>
            )}
            {contrato.fecha_fin && (
              <View style={styles.row}>
                <Text style={styles.label}>Finalización</Text>
                <Text style={styles.value}>{contrato.fecha_fin}</Text>
              </View>
            )}
          </>
        )}

        {/* Monto */}
        <Text style={styles.sectionTitle}>Monto y Condiciones de Pago</Text>
        <View style={styles.row}>
          <Text style={styles.label}>Monto total</Text>
          <Text style={styles.value}>{formatMoney(contrato.monto, contrato.moneda)} ({contrato.moneda})</Text>
        </View>
        {contrato.condiciones && (
          <Text style={[styles.bodyText, { marginTop: 4 }]}>{contrato.condiciones}</Text>
        )}

        {/* Marco legal */}
        <Text style={styles.sectionTitle}>Marco Legal y Jurisdicción</Text>
        <Text style={styles.bodyText}>{legalText}</Text>

        {/* Firmas */}
        <View style={styles.signature}>
          <View style={styles.sigBox}>
            <View style={styles.sigLine} />
            <Text style={styles.sigLabel}>DS Valerio — Proveedor</Text>
          </View>
          <View style={styles.sigBox}>
            <View style={styles.sigLine} />
            <Text style={styles.sigLabel}>{contrato.cliente_nombre} — Cliente</Text>
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>DS Valerio — Control Industrial</Text>
          <Text style={styles.footerText}>{contrato.numero}</Text>
          <Text style={styles.footerText}>{paisLabel}</Text>
        </View>
      </Page>
    </Document>
  );
}
