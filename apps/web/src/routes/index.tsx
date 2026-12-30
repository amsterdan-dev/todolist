import { createFileRoute } from '@tanstack/react-router';

import { HomePreview } from '../features/home/index';

export const Route = createFileRoute('/')({
  component: HomeRoute,
});

function HomeRoute() {
  return <HomePreview />;
}
