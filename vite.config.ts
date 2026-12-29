import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Chemins relatifs : le dossier dist/ peut être hébergé dans n'importe quel sous-dossier.
  base: './',
  plugins: [react()],
  // three.js est volumineux, mais il est chargé à part et seulement si WebGL est disponible.
  build: { chunkSizeWarningLimit: 1300 },
});
