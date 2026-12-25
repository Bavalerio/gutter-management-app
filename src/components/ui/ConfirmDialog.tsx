"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";

interface ConfirmDialogProps {
  title: string;
  description?: string;
  confirmLabel: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ title, description, confirmLabel, loading = false, onConfirm, onCancel }: ConfirmDialogProps) {
  const tc = useTranslations("common");
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 bg-black/40 flex items-end md:items-center justify-center z-[60] p-4 pb-20 md:pb-4"
    >
      <div className="card w-full max-w-sm p-6 space-y-4">
        <h3 className="font-semibold text-gray-900">{title}</h3>
        {description && <p className="text-sm text-gray-500">{description}</p>}
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="btn-secondary flex-1" disabled={loading}>
            {tc("cancelar")}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            autoFocus
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-medium hover:brightness-90 transition-colors disabled:opacity-60"
          >
            {loading && <Loader2 size={16} className="animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
