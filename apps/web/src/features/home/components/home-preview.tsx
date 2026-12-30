import { Link } from '@tanstack/react-router';

import { formatGreeting } from '../../../shared/lib/format-greeting';

export function HomePreview() {
  return (
    <main>
      <header>
        <strong>TodoList</strong>
        <nav>
          <Link to="/lists">Entrar</Link>
        </nav>
      </header>
      <section>
        <h1>{formatGreeting('TodoList')}</h1>
        <p>Organize suas listas e tarefas com clareza, cor e velocidade.</p>
      </section>
    </main>
  );
}
