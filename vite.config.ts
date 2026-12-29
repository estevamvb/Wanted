import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Caminhos relativos: o jogo funciona em qualquer endereço do GitHub Pages.
  base: './',
  plugins: [react()],
  test: {
    include: ['tests/**/*.test.ts'],
    server: { deps: { inline: [/boardgame\.io/] } },
  },
});
