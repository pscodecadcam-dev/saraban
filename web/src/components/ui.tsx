import { useEffect, useRef, type ReactNode } from 'react';

export function Alert({ children, tone = 'error' }: { children: ReactNode; tone?: 'error' | 'success' }) {
  const color =
    tone === 'error'
      ? 'border-red-300 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200'
      : 'border-teal-300 bg-teal-50 text-teal-900 dark:border-teal-800 dark:bg-teal-950 dark:text-teal-200';
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`mb-3 rounded-lg border px-3 py-2 text-sm ${color}`}>
      {children}
    </div>
  );
}

export function Spinner({ text = 'กำลังโหลด...' }: { text?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 p-6 text-sm text-slate-500">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-teal-600 border-t-transparent" />
      {text}
    </div>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="w-[min(28rem,92vw)] rounded-xl border border-slate-200 bg-white p-5 text-slate-800 backdrop:bg-black/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
    >
      <h2 className="mb-3 text-lg font-medium">{title}</h2>
      {children}
      <div className="mt-4 text-right">
        <button type="button" className="btn" onClick={onClose}>
          ปิด
        </button>
      </div>
    </dialog>
  );
}
