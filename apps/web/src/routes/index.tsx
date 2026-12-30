import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';

import { DemoAppFrame, DemoWorkspaceProvider } from '../features/demo/index';
import { HomePage } from '../features/home/index';
import { ListsWorkspace } from '../features/lists/index';
import { TasksWorkspace } from '../features/tasks/index';
import type { TaskFilters } from '../features/tasks/index';

export const Route = createFileRoute('/')({
  component: HomeRoute,
});

function HomeRoute() {
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const [taskFilters, setTaskFilters] = useState<TaskFilters>({});

  function openList(listId: string) {
    setSelectedListId(listId);
    setTaskFilters({});
  }

  function backToLists() {
    setSelectedListId(null);
    setTaskFilters({});
  }

  return (
    <HomePage
      demoSlot={
        <DemoWorkspaceProvider>
          <DemoAppFrame onResetView={backToLists}>
            {selectedListId ? (
              <TasksWorkspace
                listId={selectedListId}
                filters={taskFilters}
                onFiltersChange={setTaskFilters}
                onBack={backToLists}
                onSelectList={openList}
              />
            ) : (
              <ListsWorkspace compact containedTransition onSelectList={openList} />
            )}
          </DemoAppFrame>
        </DemoWorkspaceProvider>
      }
    />
  );
}
