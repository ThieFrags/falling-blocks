import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './', // сборку можно положить в любую папку хостинга
  test: { include: ['tests/*.test.ts'], setupFiles: ['tests/headless.ts'] },
});
