import { buildApp } from './app';

const DEFAULT_PORT = 3001;
const SHUTDOWN_TIMEOUT_MS = 10_000;

function registerShutdown(closeServer: () => Promise<void>): void {
  const handleSignal = () => {
    const timer = setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS);
    timer.unref();
    void closeServer().then(() => process.exit(0));
  };

  process.on('SIGTERM', handleSignal);
  process.on('SIGINT', handleSignal);
}

async function start(): Promise<void> {
  const app = buildApp();
  const host = process.env.HOST ?? '::';
  const port = Number(process.env.PORT ?? DEFAULT_PORT);

  registerShutdown(() => app.close());
  await app.listen({ host, port });
}

void start();
