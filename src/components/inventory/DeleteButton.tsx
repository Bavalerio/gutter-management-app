"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { IconButton } from "@/components/ui/IconButton";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import type { InventoryItemType } from "@/modules/inventory";
import { translateApiError } from "@/lib/error-i18n";

interface Props {
  type: InventoryItemType;
  id: string;
  name: string;
  onDeleted: () => void;
}

export function DeleteButton({ type, id, name, onDeleted }: Props) {
  const t = useTranslations("inventario");
  const tc = useTranslations("common");
  const te = useTranslations("errors");
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await fetch("/api/inventory", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, id }),
      });
      if (res.ok) {
        toast.success(t("eliminado", { nombre: name }));
        onDeleted();
      } else {
        const j = await res.json().catch(() => ({}));
        toast.error(translateApiError(te, j, t("errorEliminar")));
      }
    } catch {
      toast.error(t("errorEliminar"));
    } finally {
      setDeleting(false);
      setConfirming(false);
    }
  }

  return (
    <>
      <IconButton label={tc("eliminar")} onClick={() => setConfirming(true)} className="p-1.5 text-gray-400 hover:text-red-600 transition-colors rounded">
        <Trash2 size={15} />
      </IconButton>
      {confirming && (
        <ConfirmDialog
          title={t("eliminarTitulo", { nombre: name })}
          description={t("eliminarDesc")}
          confirmLabel={tc("eliminar")}
          loading={deleting}
          onConfirm={handleDelete}
          onCancel={() => setConfirming(false)}
        />
      )}
    </>
  );
}
