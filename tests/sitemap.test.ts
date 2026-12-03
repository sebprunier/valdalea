import { describe, expect, it } from 'vitest';
import { CREDITS } from '../src/content/credits';
import { robotsTxt, sitemapUrls, sitemapXml } from '../src/site/sitemap';
import config from '../vite.config';

// Toutes les pages HTML du dépôt, telles qu'elles sont écrites (la page de tournage comprise : elle ne doit pas être publiée).
const sources = import.meta.glob<string>(['../index.html', '../*/index.html'], { query: '?raw', import: 'default', eager: true });

/** Les pages publiées, et l'adresse canonique que chacune déclare. */
const published = Object.values(config.build?.rollupOptions?.input as Record<string, string>).map((file) => {
  const html = sources[`../${file}`] ?? '';
  return { file, canonical: /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1] };
});

describe('plan du site', () => {
  it('donne toutes les pages publiées, à leur adresse canonique', () => {
    expect(published.every((page) => page.canonical)).toBe(true);
    expect([...sitemapUrls()].sort()).toEqual(published.map((page) => page.canonical).sort());
  });

  it('donne le guide du testeur pendant une préversion seulement, la seule où il est publié', () => {
    const guide = `${CREDITS.site}/${CREDITS.pages.guide.path}`;
    expect(sitemapUrls(true)).toContain(guide);
    expect(sitemapUrls(false)).not.toContain(guide);
    expect(sitemapUrls(false)).toHaveLength(sitemapUrls(true).length - 1);
  });

  it('commence par l’accueil, puis le jeu', () => {
    expect(sitemapUrls(true).slice(0, 2)).toEqual([`${CREDITS.site}/`, `${CREDITS.site}/${CREDITS.gamePath}`]);
  });

  it('est un plan au format des moteurs de recherche, sans la page de tournage', () => {
    const xml = sitemapXml();
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml.match(/<loc>/g)).toHaveLength(published.length);
    expect(xml).not.toContain('bande-annonce');
  });

  it('robots.txt laisse tout explorer et mène au plan', () => {
    expect(robotsTxt()).toContain('User-agent: *');
    expect(robotsTxt()).toContain('Allow: /');
    expect(robotsTxt()).toContain(`Sitemap: ${CREDITS.site}/sitemap.xml`);
  });
});
