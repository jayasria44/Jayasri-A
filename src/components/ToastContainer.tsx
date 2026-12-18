import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useAuth();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full px-4 sm:px-0 pointer-events-none"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 shadow-sm transition-all ${
            toast.kind === 'error'
              ? 'bg-[#22211F] text-[#FFFFFF] border-[#22211F]'
              : 'bg-[#FFFFFF] text-[#22211F] border-[#E2DFDA]'
          }`}
        >
          <span className="mt-0.5 shrink-0">
            {toast.kind === 'error' ? (
              <AlertCircle className="w-4 h-4 text-[#B8B3AC]" />
            ) : toast.kind === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-[#3F3D3A]" />
            ) : (
              <Info className="w-4 h-4 text-[#3F3D3A]" />
            )}
          </span>
          <p className="text-sm leading-snug flex-1">{toast.message}</p>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="shrink-0 opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
