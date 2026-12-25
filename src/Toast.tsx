import { useEffect } from "react";
import { X } from "lucide-react";

export default function Toast({
  message,
  actionLabel,
  onAction,
  onClose,
}: {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const t = window.setTimeout(onClose, 6000);

    return () => window.clearTimeout(t);
  }, [message, onClose]);

  return (
    <div className="fixed inset-x-0 bottom-24 sm:bottom-6 z-30 flex justify-center px-4 pointer-events-none">
      <div className="pointer-events-auto flex items-center gap-4 rounded-xl bg-slate-900 dark:bg-slate-700 text-white px-4 py-3 shadow-lg text-sm animate-[fadeIn_0.2s_ease-out]">
        <span>{message}</span>

        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="font-semibold text-orange-300 hover:text-orange-200"
          >
            {actionLabel}
          </button>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mr-1 rounded-full p-1 text-slate-400 hover:text-white active:scale-95"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}