import { CREDITS } from '../content/credits';
import { cleanReferrer, countUrl, mayCount, type Hit } from '../core/stats';

/**
 * Envoie les comptages de la mesure d'audience (voir core/stats) : une image d'un pixel, demandée à GoatCounter.
 * En développement, rien ne part ; avec `?essai=stats`, la console montre ce qui serait envoyé.
 */

export interface Stats {
  /** L'ouverture du jeu. */
  visit(): void;
  /** Un événement de la partie : son nom, et un titre lisible dans le tableau de bord. */
  event(path: string, title: string): void;
  /** Le navigateur demande à ne pas être suivi : rien n'est compté, quel que soit le réglage. */
  readonly refusedByBrowser: boolean;
}

export function createStats(deps: { enabled(): boolean }): Stats {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  const refusedByBrowser = nav.doNotTrack === '1' || nav.globalPrivacyControl === true;
  const trial = import.meta.env.DEV && new URLSearchParams(window.location.search).get('essai') === 'stats';

  function send(hit: Hit): void {
    const endpoint = CREDITS.stats.endpoint;
    const allowed = mayCount({ production: import.meta.env.PROD, hostname: window.location.hostname, enabled: deps.enabled(), doNotTrack: refusedByBrowser, endpoint });
    const url = endpoint ? countUrl(endpoint, hit, String(Date.now())) : null;
    if (trial) {
      console.info('[mesure d’audience]', allowed ? 'envoyé' : 'non envoyé', url ?? '(aucun service configuré)');
      return;
    }
    if (!allowed || !url) return;
    // Une image : la façon d'appeler le compteur que documente GoatCounter. Sa réponse ne sert à rien.
    const image = new Image();
    image.referrerPolicy = 'no-referrer';
    image.src = url;
  }

  return {
    refusedByBrowser,
    visit() {
      send({ path: '/', title: CREDITS.name, event: false, screen: `${window.screen.width},${window.screen.height},${window.devicePixelRatio || 1}`, referrer: cleanReferrer(document.referrer) });
    },
    event(path, title) {
      send({ path, title, event: true });
    },
  };
}
