/**
 * La bande-annonce de la page d'accueil : une vidéo sans son, en boucle (voir src/video). Sans script, on n'en voit
 * que l'image d'attente. Avec lui, elle se lance quand elle est à l'écran et s'arrête quand on s'en éloigne ; rien
 * n'en est téléchargé avant qu'elle ne se lance.
 *
 * Elle ne démarre pas d'elle-même si le visiteur a demandé moins d'animations, ou d'économiser ses données : le bouton
 * la lance. Ce bouton l'arrête aussi, à tout moment, et le choix du visiteur l'emporte ensuite sur le reste.
 */
export function setUpTrailer(video: HTMLVideoElement, button: HTMLButtonElement): void {
  const text = button.querySelector('[data-texte]') ?? button;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
  /** Ce que le visiteur a choisi avec le bouton ; `null` tant qu'il n'a rien choisi. */
  let chosen: boolean | null = null;
  let visible = false;
  const wanted = (): boolean => chosen ?? !(calm.matches || saveData);

  const sync = (): void => {
    const playing = !video.paused;
    button.dataset.etat = playing ? 'lecture' : 'arret';
    text.textContent = playing ? 'Mettre en pause' : 'Lire la vidéo';
  };
  const apply = (): void => {
    if (visible && wanted()) {
      // Lecture refusée par le navigateur : l'image reste, et le bouton dit que la vidéo est à l'arrêt.
      if (video.paused) video.play().catch(sync);
    } else if (!video.paused) {
      video.pause();
    }
  };

  video.addEventListener('play', sync);
  video.addEventListener('pause', sync);
  button.addEventListener('click', () => {
    chosen = video.paused;
    apply();
  });
  calm.addEventListener('change', apply);
  new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      apply();
    },
    { threshold: 0.25 },
  ).observe(video);

  button.hidden = false;
  sync();
}
