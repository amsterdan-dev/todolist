import { Toast as BaseToast } from '@base-ui/react/toast';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

export const appToastManager = BaseToast.createToastManager();

export function AppToastProvider({ children }: { readonly children: ReactNode }) {
  return (
    <BaseToast.Provider toastManager={appToastManager}>
      {children}
      <BaseToast.Portal>
        <BaseToast.Viewport className="fixed right-4 bottom-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5 outline-none">
          <ToastList />
        </BaseToast.Viewport>
      </BaseToast.Portal>
    </BaseToast.Provider>
  );
}

function ToastIcon({ type }: { readonly type?: string }) {
  if (type === 'error') {
    return (
      <AlertCircle
        className="mt-0.5 size-4 shrink-0 text-rose-600 dark:text-rose-400"
        aria-hidden="true"
      />
    );
  }
  if (type === 'success') {
    return (
      <CheckCircle2
        className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
        aria-hidden="true"
      />
    );
  }
  return (
    <Info className="mt-0.5 size-4 shrink-0 text-blue-600 dark:text-blue-400" aria-hidden="true" />
  );
}

function ToastList() {
  const { toasts } = BaseToast.useToastManager();
  return (
    <>
      {toasts.map((toast) => (
        <BaseToast.Root
          key={toast.id}
          toast={toast}
          className={cn(
            'flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm shadow-xl',
            toast.type === 'error'
              ? 'border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-100'
              : toast.type === 'success'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100'
                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink)]',
          )}
        >
          <ToastIcon type={toast.type} />
          <div className="min-w-0 flex-1">
            {toast.title && <BaseToast.Title className="font-semibold" />}
            {toast.description && <BaseToast.Description className="mt-0.5 text-xs opacity-90" />}
          </div>
          <BaseToast.Close
            aria-label="Fechar notificação"
            className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md opacity-70 hover:opacity-100"
          >
            <X className="size-3.5" aria-hidden="true" />
          </BaseToast.Close>
        </BaseToast.Root>
      ))}
    </>
  );
}
