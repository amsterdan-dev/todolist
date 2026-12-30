import { FlaskConical } from 'lucide-react';

export function StagingBanner() {
  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 bg-accent px-4 py-1.5 text-center text-xs font-bold text-accent-foreground"
    >
      <FlaskConical className="size-3.5 shrink-0" />
      <span>Ambiente de Homologação (Staging) — dados de teste para validação</span>
    </div>
  );
}
