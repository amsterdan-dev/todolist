import { Toast as BaseToast } from '@base-ui/react/toast';
import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

export const appToastManager = BaseToast.createToastManager();

export function AppToastProvider({ children }: { readonly children: ReactNode }) {
  return (
    <BaseToast.Provider toastManager={appToastManager}>
      {children}
      <BaseToast.Portal>
        <BaseToast.Viewport className="fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2 outline-none">
          <ToastList />
        </BaseToast.Viewport>
      </BaseToast.Portal>
    </BaseToast.Provider>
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
            'rounded-xl border px-4 py-3 text-sm shadow-lg',
            toast.type === 'error'
              ? 'border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-100'
              : 'border-slate-200 bg-white text-slate-950 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-50',
          )}
        >
          {toast.title && <BaseToast.Title className="font-semibold" />}
          {toast.description && <BaseToast.Description className="mt-0.5 text-xs opacity-90" />}
        </BaseToast.Root>
      ))}
    </>
  );
}
