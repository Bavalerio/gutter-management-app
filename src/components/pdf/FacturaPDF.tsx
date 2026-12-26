import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
} from "@react-pdf/renderer";
import type { Venta, VentaItem } from "@/modules/sales/types";
import { formatYmd } from "@/lib/business-date";

const styles = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    fontSize: 10,
    paddingTop: 40,
    paddingBottom: 50,
    paddingHorizontal: 40,
    color: "#1a1a1a",
  },
  watermark: {
    position: "absolute",
    top: "40%",
    left: "10%",
    fontSize: 72,
    color: "#e5e7eb",
    transform: "rotate(-30deg)",
    opacity: 0.4,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 24,
    borderBottomWidth: 2,
    borderBottomColor: "#3b82f6",
    paddingBottom: 16,
  },
  company: { gap: 2 },
  companyName: { fontSize: 16, fontFamily: "Helvetica-Bold", color: "#1d4ed8" },
  companySubtitle: { fontSize: 9, color: "#6b7280" },
  docInfo: { alignItems: "flex-end", gap: 2 },
  docTitle: { fontSize: 14, fontFamily: "Helvetica-Bold", color: "#1d4ed8" },
  docNumber: { fontSize: 11, color: "#374151" },
  docDate: { fontSize: 9, color: "#6b7280" },
  section: { marginBottom: 16 },
  sectionTitle: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    color: "#6b7280",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
    paddingBottom: 3,
  },
  clientRow: { flexDirection: "row", gap: 4 },
  clientLabel: { fontSize: 9, color: "#9ca3af", width: 60 },
  clientValue: { fontSize: 10, color: "#111827", flex: 1 },
  table: { marginTop: 4 },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#f3f4f6",
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 3,
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  colDesc: { flex: 3 },
  colQty: { flex: 1, textAlign: "right" },
  colUnit: { flex: 1, textAlign: "right" },
  colSubtotal: { flex: 1, textAlign: "right" },
  thText: { fontSize: 9, fontFamily: "Helvetica-Bold", color: "#374151" },
  tdText: { fontSize: 9, color: "#374151" },
  totals: { alignItems: "flex-end", marginTop: 12, gap: 4 },
  totalRow: { flexDirection: "row", gap: 8, justifyContent: "flex-end" },
  totalLabel: { fontSize: 10, color: "#6b7280", width: 80, textAlign: "right" },
  totalValue: { fontSize: 10, color: "#111827", width: 80, textAlign: "right" },
  grandTotalLabel: {
    fontSize: 12,
    fontFamily: "Helvetica-Bold",
    color: "#1d4ed8",
    width: 80,
    textAlign: "right",
  },
  grandTotalValue: {
    fontSize: 12,
    fontFamily: "Helvetica-Bold",
    color: "#1d4ed8",
    width: 80,
    textAlign: "right",
  },
  footer: {
    position: "absolute",
    bottom: 30,
    left: 40,
    right: 40,
    borderTopWidth: 1,
    borderTopColor: "#e5e7eb",
    paddingTop: 8,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  footerText: { fontSize: 8, color: "#9ca3af" },
  proformaNote: {
    marginTop: 16,
    padding: 8,
    backgroundColor: "#fef3c7",
    borderRadius: 4,
    borderLeftWidth: 3,
    borderLeftColor: "#f59e0b",
  },
  proformaText: { fontSize: 9, color: "#92400e" },
  estadoBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 3,
    marginBottom: 4,
  },
  notasBox: { padding: 8, backgroundColor: "#f9fafb", borderRadius: 3 },
  notasText: { fontSize: 9, color: "#4b5563" },
});

function formatMoney(amount: number, moneda: string): string {
  if (moneda === "CRC") {
    return `₡${amount.toLocaleString("es-CR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
  }
  return `$${amount.toFixed(2)}`;
}

interface Props {
  venta: Venta & { venta_items: VentaItem[] };
}

export function FacturaPDF({ venta }: Props) {
  const isProforma = venta.tipo === "proforma";
  const docLabel = isProforma ? "PROFORMA" : "FACTURA";
  const paisLabel = venta.pais === "CR" ? "Costa Rica" : "Panamá";
  const fechaLabel = formatYmd(venta.fecha, "es-CR", { year: "numeric", month: "long", day: "numeric" });

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {isProforma && (
          <Text style={styles.watermark}>PROFORMA</Text>
        )}

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.company}>
            <Text style={styles.companyName}>DS Valerio</Text>
            <Text style={styles.companySubtitle}>Control Industrial</Text>
            <Text style={styles.companySubtitle}>{paisLabel}</Text>
          </View>
          <View style={styles.docInfo}>
            <Text style={styles.docTitle}>{docLabel}</Text>
            <Text style={styles.docNumber}>{venta.numero_factura}</Text>
            <Text style={styles.docDate}>{fechaLabel}</Text>
          </View>
        </View>

        {/* Client info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Cliente</Text>
          <View style={styles.clientRow}>
            <Text style={styles.clientLabel}>Nombre</Text>
            <Text style={styles.clientValue}>{venta.cliente_nombre ?? "—"}</Text>
          </View>
          {venta.cliente_tel && (
            <View style={styles.clientRow}>
              <Text style={styles.clientLabel}>Teléfono</Text>
              <Text style={styles.clientValue}>{venta.cliente_tel}</Text>
            </View>
          )}
          <View style={styles.clientRow}>
            <Text style={styles.clientLabel}>País</Text>
            <Text style={styles.clientValue}>{paisLabel}</Text>
          </View>
          <View style={styles.clientRow}>
            <Text style={styles.clientLabel}>Moneda</Text>
            <Text style={styles.clientValue}>{venta.moneda}</Text>
          </View>
        </View>

        {/* Items table */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Detalle</Text>
          <View style={styles.table}>
            <View style={styles.tableHeader}>
              <Text style={[styles.thText, styles.colDesc]}>Descripción</Text>
              <Text style={[styles.thText, styles.colQty]}>Cant.</Text>
              <Text style={[styles.thText, styles.colUnit]}>P. Unit.</Text>
              <Text style={[styles.thText, styles.colSubtotal]}>Subtotal</Text>
            </View>
            {venta.venta_items.map((item) => (
              <View key={item.id} style={styles.tableRow}>
                <Text style={[styles.tdText, styles.colDesc]}>{item.descripcion}</Text>
                <Text style={[styles.tdText, styles.colQty]}>{item.cantidad}</Text>
                <Text style={[styles.tdText, styles.colUnit]}>
                  {formatMoney(item.precio_unitario, venta.moneda)}
                </Text>
                <Text style={[styles.tdText, styles.colSubtotal]}>
                  {formatMoney(item.subtotal, venta.moneda)}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Totals */}
        <View style={styles.totals}>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Subtotal</Text>
            <Text style={styles.totalValue}>{formatMoney(venta.subtotal, venta.moneda)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.grandTotalLabel}>Total</Text>
            <Text style={styles.grandTotalValue}>{formatMoney(venta.total, venta.moneda)}</Text>
          </View>
        </View>

        {/* Notas */}
        {venta.notas && (
          <View style={[styles.section, { marginTop: 16 }]}>
            <Text style={styles.sectionTitle}>Notas</Text>
            <View style={styles.notasBox}>
              <Text style={styles.notasText}>{venta.notas}</Text>
            </View>
          </View>
        )}

        {/* Proforma notice */}
        {isProforma && (
          <View style={styles.proformaNote}>
            <Text style={styles.proformaText}>
              Este documento es una proforma y no tiene validez fiscal. Los precios y condiciones
              indicados están sujetos a cambio hasta la emisión de la factura definitiva.
            </Text>
          </View>
        )}

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>DS Valerio — Control Industrial</Text>
          <Text style={styles.footerText}>{venta.numero_factura}</Text>
          <Text style={styles.footerText}>{docLabel}</Text>
        </View>
      </Page>
    </Document>
  );
}
