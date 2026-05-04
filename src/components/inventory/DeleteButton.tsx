"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { InventoryItemType } from "@/modules/inventory";

interface Props {
  type: InventoryItemType;
  id: string;
  name: string;
  onDeleted: () => void;
}

export function DeleteButton({ type, id, name, onDeleted }: Props) {
  const [confirm, setConfirm] = useState(false);

  async function handleDelete() {
    const res = await fetch("/api/inventory", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, id }),
    });
    if (res.ok) {
      toast.success(`"${name}" eliminado`);
      onDeleted();
    } else {
      const j = await res.json();
      toast.error(j.error ?? "Error al eliminar");
    }
    setConfirm(false);
  }

  if (!confirm) {
    return (
      <button onClick={() => setConfirm(true)} className="p-1.5 text-gray-400 hover:text-red-600 transition-colors rounded">
        <Trash2 size={15} />
      </button>
    );
  }

  return (
    <span className="flex items-center gap-1 text-xs">
      <button onClick={handleDelete} className="text-red-600 font-medium hover:underline">Eliminar</button>
      <span className="text-gray-300">/</span>
      <button onClick={() => setConfirm(false)} className="text-gray-500 hover:underline">Cancelar</button>
    </span>
  );
}
