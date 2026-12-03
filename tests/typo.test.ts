import { describe, expect, it } from 'vitest';
import { typo, typoHtml } from '../src/ui/typo';
import config from '../vite.config';

const NBSP = ' ';
/** Le texte, où chaque espace insécable est rendue visible. */
const shown = (text: string): string => text.replaceAll(NBSP, '_');

describe('espaces insécables', () => {
  it('à l’intérieur des guillemets', () => {
    expect(shown(typo('Lucien se lève : « Mon chat est resté là-haut. »'))).toBe('Lucien se lève_: «_Mon chat est resté là-haut._»');
    expect(shown(typo('le chapitre « La crue de la Follette » est terminé'))).toBe('le chapitre «_La crue de la Follette_» est terminé');
  });

  it('devant les deux-points, le point-virgule, le point d’interrogation et le point d’exclamation', () => {
    expect(shown(typo('Pourquoi ? Parce que : un ; deux ! Trois.'))).toBe('Pourquoi_? Parce que_: un_; deux_! Trois.');
    expect(shown(typo('« Venez ! On part tant qu’on peut encore ! »'))).toBe('«_Venez_! On part tant qu’on peut encore_!_»');
  });

  it('nulle part ailleurs', () => {
    for (const text of ['Une phrase, sans rien de tout cela.', 'https://www.valdalea.fr/?page=1', '14 h 15 — reste 45 min', 'contact@valdalea.fr', '']) expect(typo(text), text).toBe(text);
  });

  it('un texte qui a déjà ses espaces insécables ne change pas', () => {
    const text = typo('« Bon. Allons-y. » Et après ?');
    expect(typo(text)).toBe(text);
  });
});

describe('espaces insécables des pages', () => {
  const pages = import.meta.glob<string>(['../index.html', '../jouer/index.html', '../guide-du-testeur/index.html', '../communes-et-enseignants/index.html', '../presse/index.html', '../mentions-legales/index.html', '../accessibilite/index.html'], { query: '?raw', import: 'default', eager: true });

  it('seul le texte est touché : ni les balises, ni les attributs, ni les scripts, ni les styles, ni le code cité', () => {
    const html = [
      '<!-- un commentaire : laissé tel quel -->',
      '<p title="Attention : un attribut">Attention : un texte, « cité » !</p>',
      '<script>var a = b ? c : d; // « rien »</script>',
      '<style>a :hover { color: red }</style>',
      '<p>Le code <code>x ? y : z</code> reste ; le texte, non.</p>',
    ].join('\n');
    expect(shown(typoHtml(html))).toBe(
      [
        '<!-- un commentaire : laissé tel quel -->',
        '<p title="Attention : un attribut">Attention_: un texte, «_cité_»_!</p>',
        '<script>var a = b ? c : d; // « rien »</script>',
        '<style>a :hover { color: red }</style>',
        '<p>Le code <code>x ? y : z</code> reste_; le texte, non.</p>',
      ].join('\n'),
    );
  });

  it.each(Object.entries(pages))('%s : rien d’autre ne change que des espaces', (_path, html) => {
    const out = typoHtml(html);
    expect(out.replaceAll(NBSP, ' ')).toBe(html);
    // La page a bien du texte à corriger, et ses scripts n'en reçoivent pas.
    expect(out).toContain(NBSP);
    for (const script of out.match(/<script\b[\s\S]*?<\/script>/g) ?? []) expect(script).not.toContain(NBSP);
  });

  it('toutes les pages du site passent par là à la construction', () => {
    // Chaque page construite est lue ici (le guide du testeur aussi, qui n'est construit que pendant une préversion).
    const read = Object.keys(pages).map((path) => path.replace('../', ''));
    for (const file of Object.values(config.build?.rollupOptions?.input as Record<string, string>)) expect(read, file).toContain(file);
    expect(config.plugins?.flat().some((plugin) => plugin && 'name' in plugin && plugin.name === 'espaces-insecables')).toBe(true);
  });
});
