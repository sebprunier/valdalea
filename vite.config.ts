import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Chemins relatifs : le site fonctionne quel que soit le sous-dossier d'hébergement.
  base: './',
  build: {
    target: 'es2022',
    // Le jeu, et les pages qui se lisent sans lancer de partie.
    rollupOptions: { input: { jeu: 'index.html', 'guide-du-testeur': 'guide-du-testeur.html', 'mentions-legales': 'mentions-legales.html', accessibilite: 'accessibilite.html' } },
  },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
