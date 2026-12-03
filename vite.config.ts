import { defineConfig } from 'vitest/config';
import { CREDITS } from './src/content/credits.ts';
import { GAME_FILE, layout, pageFile, type SitePage } from './src/site/layout.ts';
import { robotsTxt, sitemapXml } from './src/site/sitemap.ts';
import { typoHtml } from './src/ui/typo.ts';

/** Les pages du site, chacune dans son dossier : l'accueil à la racine, le jeu, et celles qui se lisent sans lancer de partie. */
const FILES = [GAME_FILE, ...(Object.keys(CREDITS.pages) as SitePage[]).map(pageFile)];
/** Le dossier d'une page, qui est aussi son adresse : « jouer », « guide-du-testeur » ; rien pour l'accueil. */
const folderOf = (file: string): string => file.slice(0, Math.max(0, file.lastIndexOf('/')));
const FOLDERS = new Set(FILES.map(folderOf).filter((folder) => folder !== ''));

/** Comme chez l'hébergeur : l'adresse d'une page sans sa barre finale (`/jouer`) mène à la page (`/jouer/`). */
function versLeDossier(req: { url?: string }, res: { writeHead(status: number, headers: Record<string, string>): unknown; end(): unknown }, next: () => void): void {
  const [path, query] = (req.url ?? '').split('?');
  if (!FOLDERS.has(path.slice(1))) return next();
  res.writeHead(301, { Location: `${path}/${query ? `?${query}` : ''}` });
  res.end();
}

export default defineConfig({
  // Chemins relatifs : le site fonctionne quel que soit le sous-dossier d'hébergement.
  base: './',
  // Plusieurs pages, chacune à son adresse : une adresse inconnue est une erreur, pas la page d'accueil.
  appType: 'mpa',
  plugins: [
    // L'en-tête et le pied de page du site, les mêmes sur toutes ses pages, posés à la place de leurs repères.
    { name: 'gabarit-du-site', transformIndexHtml: { order: 'pre', handler: (html: string, context: { path: string }) => layout(html, context.path) } },
    // Les pages s'écrivent avec des espaces ordinaires : leurs espaces insécables sont posées ici, comme le jeu pose les siennes.
    { name: 'espaces-insecables', transformIndexHtml: (html: string) => typoHtml(html) },
    // Le projet n'a pas les types de Node : ceux du serveur sont opaques, d'où la conversion.
    { name: 'adresses-sans-barre', configureServer: (server) => void server.middlewares.use(versLeDossier as never), configurePreviewServer: (server) => void server.middlewares.use(versLeDossier as never) },
    // Pour les moteurs de recherche : le plan du site et robots.txt, écrits d'après la liste des pages (src/site/sitemap.ts).
    {
      name: 'plan-du-site',
      apply: 'build',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemapXml() });
        this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robotsTxt() });
      },
    },
  ],
  build: {
    target: 'es2022',
    // Chaque page sous le nom de son dossier ; le jeu sous le sien, « jeu ».
    rollupOptions: { input: Object.fromEntries(FILES.map((file) => [file === GAME_FILE ? 'jeu' : folderOf(file) || 'accueil', file])) },
  },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
