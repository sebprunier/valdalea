import { defineConfig } from 'vitest/config';
import { typoHtml } from './src/ui/typo.ts';

/** Comme chez l'hébergeur : `/jouer`, sans sa barre finale, mène au jeu (`/jouer/`). */
function versLeJeu(req: { url?: string }, res: { writeHead(status: number, headers: Record<string, string>): unknown; end(): unknown }, next: () => void): void {
  const [path, query] = (req.url ?? '').split('?');
  if (path !== '/jouer') return next();
  res.writeHead(301, { Location: `/jouer/${query ? `?${query}` : ''}` });
  res.end();
}

export default defineConfig({
  // Chemins relatifs : le site fonctionne quel que soit le sous-dossier d'hébergement.
  base: './',
  plugins: [
    // Les pages s'écrivent avec des espaces ordinaires : leurs espaces insécables sont posées ici, comme le jeu pose les siennes.
    { name: 'espaces-insecables', transformIndexHtml: (html: string) => typoHtml(html) },
    // Le projet n'a pas les types de Node : ceux du serveur sont opaques, d'où la conversion.
    { name: 'adresse-du-jeu', configureServer: (server) => void server.middlewares.use(versLeJeu as never), configurePreviewServer: (server) => void server.middlewares.use(versLeJeu as never) },
  ],
  build: {
    target: 'es2022',
    // La page d'accueil, à la racine ; le jeu, à sa propre adresse ; et les pages qui se lisent sans lancer de partie.
    rollupOptions: { input: { accueil: 'index.html', jeu: 'jouer/index.html', 'guide-du-testeur': 'guide-du-testeur.html', 'mentions-legales': 'mentions-legales.html', accessibilite: 'accessibilite.html' } },
  },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
