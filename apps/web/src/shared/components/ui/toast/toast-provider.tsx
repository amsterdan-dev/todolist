import { Toast } from '@base-ui/react/toast';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '../../../lib/cn';

function ToastList() {
  const { toasts } = Toast.useToastManager();
  return (
    <Toast.Portal>
      <Toast.Viewport className="fixed right-4 bottom-4 z-[60] flex w-[min(92vw,24rem)] flex-col gap-2 outline-none">
        {toasts.map((toast) => (
          <Toast.Root
            key={toast.id}
            toast={toast}
            className={cn(
              'relative flex items-start justify-between gap-3 rounded-xl border border-border bg-surface p-4 text-sm text-foreground shadow-lg transition-all duration-200 data-[ending-style]:translate-y-2 data-[ending-style]:opacity-0 data-[starting-style]:translate-y-2 data-[starting-style]:opacity-0',
              toast.type === 'error' &&
                'border-destructive/50 bg-destructive text-destructive-foreground',
            )}
          >
            <div className="flex flex-col gap-0.5">
              {toast.title ? (
                <Toast.Title className="font-semibold">{toast.title}</Toast.Title>
              ) : null}
              {toast.description ? (
                <Toast.Description className="text-xs opacity-90">
                  {toast.description}
                </Toast.Description>
              ) : null}
            </div>
            <Toast.Close
              aria-label="Fechar aviso"
              className="inline-flex size-6 shrink-0 items-center justify-center rounded-md opacity-75 hover:opacity-100 cursor-pointer"
            >
              <X className="size-3.5" />
            </Toast.Close>
          </Toast.Root>
        ))}
      </Toast.Viewport>
    </Toast.Portal>
  );
}

export function AppToastProvider({ children }: { children: ReactNode }) {
  return (
    <Toast.Provider timeout={4_000}>
      {children}
      <ToastList />
    </Toast.Provider>
  );
}

export function useAppToast() {
  const manager = Toast.useToastManager();
  return {
    success: (title: string, description?: string) =>
      manager.add({ title, description, type: 'success' }),
    error: (title: string, description?: string) =>
      manager.add({ title, description, type: 'error' }),
    info: (title: string, description?: string) =>
      manager.add({ title, description, type: 'info' }),
  };
}
