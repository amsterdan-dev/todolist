import type { ListOutput, TaskOutput, TaskPriority, TaskStatus } from '@todolist/contracts';

function formatDateOffset(now: Date, offsetDays: number): string {
  const date = new Date(now.getTime() + offsetDays * 86_400_000);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function buildSeededLists(iso: string): ListOutput[] {
  return [
    {
      id: 'demo-list-launch',
      title: 'Lançamento v1',
      color: 'rose',
      illustration: 'rocket',
      position: 0,
      createdAt: iso,
      updatedAt: iso,
    },
    {
      id: 'demo-list-study',
      title: 'Estudos TypeScript',
      color: 'emerald',
      illustration: 'botanical',
      position: 1,
      createdAt: iso,
      updatedAt: iso,
    },
    {
      id: 'demo-list-creative',
      title: 'Rotina Criativa',
      color: 'amber',
      illustration: 'sunburst',
      position: 2,
      createdAt: iso,
      updatedAt: iso,
    },
  ];
}

interface SeedTaskTemplate {
  id: string;
  listId: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  offsetDays: number;
  position: number;
}

const SEED_TASKS: SeedTaskTemplate[] = [
  {
    id: 'demo-task-1',
    listId: 'demo-list-launch',
    title: 'Revisar paleta de cores e ilustrações 2D',
    description: 'Validar contraste AA no modo claro e escuro antes de publicar.',
    status: 'pending',
    priority: 'high',
    offsetDays: 0,
    position: 0,
  },
  {
    id: 'demo-task-2',
    listId: 'demo-list-launch',
    title: 'Testar drag-and-drop na lista de tarefas',
    description: 'Arrastar pela alça lateral ou usar as setas do teclado.',
    status: 'pending',
    priority: 'medium',
    offsetDays: 2,
    position: 1,
  },
  {
    id: 'demo-task-3',
    listId: 'demo-list-launch',
    title: 'Configurar ambiente Docker-first',
    description: null,
    status: 'completed',
    priority: 'low',
    offsetDays: -1,
    position: 2,
  },
  {
    id: 'demo-task-4',
    listId: 'demo-list-study',
    title: 'Praticar contratos oRPC com Zod v4',
    description: 'Garantir tipagem end-to-end sem código duplicado.',
    status: 'pending',
    priority: 'high',
    offsetDays: 1,
    position: 0,
  },
  {
    id: 'demo-task-5',
    listId: 'demo-list-creative',
    title: 'Separar referências de micro-interações',
    description: null,
    status: 'pending',
    priority: 'medium',
    offsetDays: 4,
    position: 0,
  },
];

export function buildSeededTasks(now: Date, iso: string): TaskOutput[] {
  return SEED_TASKS.map((item) => ({
    id: item.id,
    listId: item.listId,
    title: item.title,
    description: item.description,
    status: item.status,
    priority: item.priority,
    dueDate: formatDateOffset(now, item.offsetDays),
    position: item.position,
    completedAt: item.status === 'completed' ? iso : null,
    createdAt: iso,
    updatedAt: iso,
  }));
}
