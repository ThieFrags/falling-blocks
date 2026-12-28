import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './', // сборку можно положить в любую папку хостинга
  plugins: [react()],
  test: { include: ['tests/*.test.ts'], setupFiles: ['tests/headless.ts'] },
});
