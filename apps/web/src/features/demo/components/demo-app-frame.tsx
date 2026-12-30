import { Link } from '@tanstack/react-router';
import { RotateCcw, Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';

import { Button, buttonVariants } from '../../../shared/components/ui/button';
import { useAppToast } from '../../../shared/components/ui/toast/index';
import { useWorkspace } from '../../../shared/lib/workspace-data-source';

export interface DemoAppFrameProps {
  children: ReactNode;
  onResetView: () => void;
}

export function DemoAppFrame({ children, onResetView }: DemoAppFrameProps) {
  const workspace = useWorkspace();
  const toast = useAppToast();
  const limits = workspace.demoLimits;

  function handleReset() {
    limits?.resetDemo();
    onResetView();
    toast.info('Demonstração reiniciada', 'As listas de exemplo foram restauradas.');
  }

  return (
    <div className="mx-auto max-w-4xl overflow-hidden rounded-[2rem] border-2 border-border bg-surface shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-raised px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="size-3 rounded-full bg-[#ff4757]" />
            <span className="size-3 rounded-full bg-[#ffcf33]" />
            <span className="size-3 rounded-full bg-[#34d399]" />
          </div>
          <span className="text-xs font-semibold text-muted-foreground">
            Demonstração interativa · salva localmente por 7 dias (máx. {limits?.maxLists ?? 5}{' '}
            listas e {limits?.maxTasksPerList ?? 20} tarefas)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={handleReset}>
            <RotateCcw className="size-3.5" />
            <span>Reiniciar</span>
          </Button>
          <Link to="/sign-up" className={buttonVariants({ variant: 'accent', size: 'sm' })}>
            <Sparkles className="size-3.5" />
            <span>Criar conta grátis</span>
          </Link>
        </div>
      </div>

      <div className="relative min-h-[34rem] bg-background p-4 sm:p-6">{children}</div>
    </div>
  );
}
