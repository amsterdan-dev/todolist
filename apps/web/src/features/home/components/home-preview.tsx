import { formatGreeting } from '../../../shared/lib/format-greeting';

export function HomePreview() {
  return (
    <main>
      <h1>{formatGreeting('TodoList')}</h1>
      <p>Fundação Docker-first + TanStack Start + Nitro v3 pronta.</p>
    </main>
  );
}
