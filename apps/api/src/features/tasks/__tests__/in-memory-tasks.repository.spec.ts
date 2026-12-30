import { InMemoryTasksRepositoryFake } from './in-memory-tasks.repository.fake';
import { runTasksRepositoryContract } from './tasks-repository.contract';

runTasksRepositoryContract('InMemoryTasksRepositoryFake', async () => {
  const fake = new InMemoryTasksRepositoryFake();
  return {
    repository: fake,
    ownershipChecker: fake,
    seedList: async ({ userId, listId }) => {
      fake.registerList(listId, userId);
    },
  };
});
