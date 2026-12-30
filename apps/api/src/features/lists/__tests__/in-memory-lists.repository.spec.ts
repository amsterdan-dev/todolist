import { InMemoryListsRepositoryFake } from './in-memory-lists.repository.fake';
import { runListsRepositoryContract } from './lists-repository.contract';

runListsRepositoryContract('InMemoryListsRepositoryFake', async () => {
  const repository = new InMemoryListsRepositoryFake();
  return {
    repository,
    seedUser: async () => undefined,
    seedTask: async (entry) => {
      repository.seedTask(entry);
    },
  };
});
