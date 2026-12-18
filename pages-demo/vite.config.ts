import { fileURLToPath } from 'node:url';
import { copyFile } from 'node:fs/promises';
import { defineConfig } from 'vite';

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: '/izin-jam-terbang/',
  build: { outDir: '../dist-pages', emptyOutDir: true },
  plugins: [
    {
      name: 'include-upstream-licenses',
      writeBundle: async () => {
        await copyFile(
          new URL('../LICENSE', import.meta.url),
          new URL('../dist-pages/LICENSE.txt', import.meta.url),
        );
        await copyFile(
          new URL(
            '../node_modules/@flowmap.gl/layers/LICENSE',
            import.meta.url,
          ),
          new URL('../dist-pages/LICENSE-flowmap.txt', import.meta.url),
        );
      },
    },
  ],
});
