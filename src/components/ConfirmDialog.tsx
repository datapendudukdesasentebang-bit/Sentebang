import { AlertTriangle, CheckCircle2, X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  details?: string[];
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  details,
  confirmLabel = 'Ya, Lanjutkan',
  cancelLabel = 'Batal',
  variant = 'primary',
  isLoading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  const isDanger = variant === 'danger';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#14201A]/45 backdrop-blur-[2px] no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md bg-white border border-[#E2E6E3] rounded-xl shadow-xl overflow-hidden">
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div
                className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                  isDanger ? 'bg-[#FEF2F2] text-[#B91C1C]' : 'bg-[#ECF4F0] text-[#1B5E42]'
                }`}
              >
                {isDanger ? (
                  <AlertTriangle className="h-5 w-5" />
                ) : (
                  <CheckCircle2 className="h-5 w-5" />
                )}
              </div>
              <div>
                <h3
                  id="confirm-dialog-title"
                  className="font-display text-base font-semibold text-[#14201A]"
                >
                  {title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#526058]">{description}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onCancel}
              disabled={isLoading}
              aria-label="Tutup dialog"
              className="rounded-lg p-1.5 text-[#526058] hover:bg-[#F1F4F2] hover:text-[#14201A] transition-colors disabled:opacity-50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {details && details.length > 0 && (
            <div className="mt-4 max-h-40 overflow-y-auto rounded-lg border border-[#E2E6E3] bg-[#F7F8F7] px-3.5 py-2.5">
              <ul className="space-y-1 text-xs text-[#334039]">
                {details.map((item, idx) => (
                  <li key={idx} className="truncate font-mono">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#E2E6E3] bg-[#FAFBFB] px-6 py-3.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="rounded-lg border border-[#D4DAD6] bg-white px-4 py-2 text-sm font-medium text-[#14201A] hover:bg-[#F1F4F2] transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={`rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors disabled:opacity-60 whitespace-nowrap ${
              isDanger
                ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
                : 'bg-[#1B5E42] hover:bg-[#144732]'
            }`}
          >
            {isLoading ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
