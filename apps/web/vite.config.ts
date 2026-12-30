import tailwindcss from '@tailwindcss/vite';
import redact from '@tanstack/redact/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { nitro } from 'nitro/vite';
import { defineConfig } from 'vite-plus';

const enableRedact = process.env.ENABLE_REDACT !== 'false';

export default defineConfig({
  plugins: [
    ...(enableRedact ? redact() : []),
    tailwindcss(),
    tanstackStart(),
    nitro({
      devServer: {
        accessControl: {
          trustedHosts: ['web'],
          trustedIPs: ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', 'fc00::/7'],
        },
      },
    }),
    viteReact(),
  ],
  resolve: {
    tsconfigPaths: true,
  },
  server: {
    allowedHosts: ['web', 'localhost', '127.0.0.1'],
  },
  test: {
    environment: 'node',
    include: ['src/**/*.spec.{ts,tsx}'],
  },
});
