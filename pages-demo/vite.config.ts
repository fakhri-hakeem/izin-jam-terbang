import { fileURLToPath } from 'node:url';
import { copyFile } from 'node:fs/promises';
import { defineConfig } from 'vite';

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: '/izin-jam-terbang/',
  publicDir: false,
  build: { outDir: '../dist-pages', emptyOutDir: true },
  plugins: [
    {
      name: 'include-upstream-license',
      writeBundle: () =>
        copyFile(
          new URL('../LICENSE', import.meta.url),
          new URL('../dist-pages/LICENSE.txt', import.meta.url),
        ),
    },
  ],
});
