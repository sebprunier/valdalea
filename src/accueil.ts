import { glanceAtSave } from './core/saveGlance';
import { PAGES } from './core/stats';
import { createStats } from './ui/stats';

/**
 * La page d'accueil du site se lit sans ce script. Il n'y ajoute que deux choses : le bouton « Jouer » devient
 * « Reprendre ma partie » quand ce navigateur en garde une, et la visite est comptée, à part de celles du jeu
 * (voir core/stats), sauf si le joueur a coupé la mesure d'audience dans les réglages du jeu.
 */

let glance = glanceAtSave({ getItem: () => null });
try {
  glance = glanceAtSave(window.localStorage);
} catch {
  // Le navigateur refuse l'accès au stockage : la page reste telle qu'elle est écrite.
}

if (glance.exists) {
  for (const link of document.querySelectorAll<HTMLElement>('[data-jouer]')) link.textContent = 'Reprendre ma partie';
}

createStats({ enabled: () => glance.stats }).visit(PAGES.home);
