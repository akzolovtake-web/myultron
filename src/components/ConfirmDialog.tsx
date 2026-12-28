import { useEffect } from 'react';
import { ShieldAlert } from 'lucide-react';
import type { PendingConfirmation } from '../types';

interface ConfirmDialogProps {
  pending: PendingConfirmation;
  onApprove: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ pending, onApprove, onCancel }: ConfirmDialogProps) {
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onCancel]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md rounded-xl border border-[#232732] bg-[#0F1116] p-6 shadow-2xl">
        <div className="flex items-start gap-3.5">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#3F1D20] bg-[#1F1012] text-[#F87171]">
            <ShieldAlert className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id="confirm-dialog-title"
              className="text-base font-semibold tracking-tight text-[#F4F4F5]"
            >
              {pending.title}
            </h2>
            <p className="mt-1 text-xs text-[#8E95A5]">
              {pending.name} · CONFIRM_DANGEROUS = True
            </p>
          </div>
        </div>

        <pre className="mt-4 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-[#1E222B] bg-[#07080A] p-3.5 font-mono text-xs leading-relaxed text-[#E4E4E7]">
          {pending.detail}
        </pre>

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="whitespace-nowrap rounded-lg border border-[#262B37] bg-[#151820] px-4 py-2 text-xs font-medium text-[#D4D4D8] transition-colors hover:bg-[#1C202A] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#71717A]"
          >
            Отмена
          </button>
          <button
            type="button"
            onClick={onApprove}
            className="whitespace-nowrap rounded-lg bg-[#EF4444] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#DC2626] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EF4444]"
          >
            Подтвердить
          </button>
        </div>
      </div>
    </div>
  );
}
