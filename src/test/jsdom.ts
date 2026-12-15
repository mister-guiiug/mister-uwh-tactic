/**
 * CE QUE jsdom 31.1 A RENDU RÉEL, ET QUE CERTAINS TESTS SUPPOSAIENT ABSENT.
 *
 * Jusqu'à 31.0, jsdom n'avait ni `window.matchMedia` ni
 * `element.setPointerCapture` : le socle (`useMediaQuery`) et le tableau
 * (`setPointerCapture?.()`) s'en passaient, et ces tests en héritaient sans
 * le dire. Depuis 31.1, les deux existent et suivent la spécification ; les
 * aides ci-dessous rendent EXPLICITE l'environnement que ces tests décrivent.
 */

/**
 * UN ÉCRAN OÙ AUCUNE REQUÊTE MÉDIA NE RÉPOND OUI, sauf celles que `matches`
 * retient. jsdom 31.1 répond sur un écran virtuel de 1024 × 768 : `(min-width:
 * 64rem)` y est vraie (le rail du bureau) et `(max-height: 50rem)` aussi (la
 * carte « Quoi de neuf » repliée). Un test qui décrit un téléphone, ou un grand
 * écran assez haut, le pose ici plutôt que d'en dépendre.
 */
export function stubMedia(matches: (query: string) => boolean = () => false) {
  window.matchMedia = (query: string) =>
    ({
      matches: matches(query),
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

/**
 * LA CAPTURE DU POINTEUR, MUETTE. Un `fireEvent.pointerDown` n'active aucun
 * pointeur dans jsdom : depuis 31.1, `setPointerCapture` lève alors
 * `NotFoundError`, comme le veut la spécification, et le geste s'arrête avant
 * d'avoir rien tracé. Au navigateur, le pointeur d'un vrai toucher est actif
 * et la capture réussit : c'est l'outil de test qui manque, pas le code.
 */
export function muteCapture() {
  for (const name of ['setPointerCapture', 'releasePointerCapture'] as const) {
    Object.defineProperty(Element.prototype, name, {
      configurable: true,
      value: () => {},
    });
  }
}
