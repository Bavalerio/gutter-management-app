"use client";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50">
      <div className="max-w-lg w-full bg-surface rounded-xl shadow p-8 space-y-4">
        <h1 className="text-lg font-semibold text-red-600">Error al cargar</h1>
        <pre className="text-xs bg-gray-100 rounded p-3 overflow-auto whitespace-pre-wrap break-all">
          {error.message}
          {error.digest ? `\ndigest: ${error.digest}` : ""}
        </pre>
        <button
          onClick={reset}
          className="px-4 py-2 bg-blue-600 text-white rounded text-sm hover:brightness-90"
        >
          Reintentar
        </button>
      </div>
    </div>
  );
}
