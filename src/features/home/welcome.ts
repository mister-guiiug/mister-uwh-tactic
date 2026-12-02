import { create } from 'zustand';
import { modeStored } from '../board/mode.ts';
import { boardStore } from '../board/store.ts';
import { onWrittenArrival } from '../board/written.ts';
import { usedBefore } from '../nouveautes/model.ts';
import { newsStore, useNews } from '../nouveautes/store.ts';

/**
 * L'ACCUEIL DU PREMIER LANCEMENT (ADR 0047) : une carte sur le tableau, qui
 * dit ce que fait l'application et propose d'ouvrir un exemple ou de partir
 * d'un tableau vide. Elle remplace la carte qui demandait de choisir un mode
 * à quelqu'un qui ne savait pas encore à quoi sert l'application.
 *
 * Ce module décide SI elle paraît ; ce qu'elle montre est dans
 * `WelcomeCard.tsx`.
 */

/**
 * L'ACCUEIL EST DÛ : la clé est posée tant que le nouveau venu n'a pas
 * répondu, et retirée dès qu'il ne l'attend plus. Sans elle, l'accueil ne
 * tiendrait qu'à la toute première lecture : « Quoi de neuf » marque le
 * nouveau venu en le voyant passer (`createNews`), et un rechargement, ou
 * l'application installée puis rouverte, en ferait un habitué.
 */
export const WELCOME_KEY = 'mister-uwh-tactic:accueil';

/** Ce que lit la première lecture de la page. */
export interface WelcomeSignals {
  /** L'accueil était dû à l'ouverture d'avant, et n'a pas eu de réponse. */
  owed: boolean;
  /** Nouveau venu, au verdict de « Quoi de neuf » (`nouveautes/model.ts`). */
  newcomer: boolean;
  /** Une trace d'usage, ou un brouillon touché (`usedBefore`). */
  used: boolean;
  /** Un mode retenu : la carte d'avant a eu sa réponse, ou « ⋯ » a servi. */
  mode: boolean;
  /** L'adresse porte un lien partagé : on vient voir ce qu'on a reçu. */
  link: boolean;
}

/**
 * QUI VOIT L'ACCUEIL : le nouveau venu, et lui seul, jusqu'à sa réponse.
 *
 * - `newcomer` est le signal de « Quoi de neuf » (ADR 0039), réutilisé : ni
 *   lot réglé, ni trace d'usage. `owed` le prolonge d'une ouverture à
 *   l'autre ;
 * - `used` et `mode` l'arrêtent : l'appareil a servi depuis. LE MODE COMPTE
 *   ICI, alors qu'il ne fait pas un habitué pour « Quoi de neuf » : la carte
 *   que celle-ci remplace l'écrivait à chaque réponse, et qui y a répondu a
 *   déjà eu son premier lancement. C'est aussi ce qui tient la suite e2e,
 *   qui pose le mode d'office, sur les écrans qu'elle décrit ;
 * - `link` aussi : un schéma, une séance ou un carnet reçus s'ouvrent, et
 *   c'est eux qu'on vient voir. L'application route par chemin (ADR 0001) :
 *   un fragment à l'arrivée est un lien partagé.
 */
export const welcomes = (signals: WelcomeSignals): boolean =>
  (signals.owed || signals.newcomer) &&
  !signals.used &&
  !signals.mode &&
  !signals.link;

function readOwed(): boolean {
  try {
    return localStorage.getItem(WELCOME_KEY) !== null;
  } catch {
    return false;
  }
}

function writeOwed(owed: boolean): void {
  try {
    if (owed) localStorage.setItem(WELCOME_KEY, JSON.stringify(true));
    else localStorage.removeItem(WELCOME_KEY);
  } catch {
    // Stockage refusé : rien ne se garde, l'appareil est un nouveau venu à
    // chaque ouverture, et revoit l'accueil.
  }
}

interface WelcomeState {
  /** L'accueil est à montrer. */
  shown: boolean;
  /** Répondu : il ne revient plus. */
  close: () => void;
}

/**
 * L'ÉTAT DE L'ACCUEIL, DÉCIDÉ UNE FOIS, À LA PREMIÈRE LECTURE DE LA PAGE,
 * comme « Quoi de neuf » et pour la même raison : la session écrit, et ses
 * propres écritures feraient passer le nouveau venu pour un habitué.
 *
 * IL SE RETIRE QUAND UNE PHASE ARRIVE SUR LE TABLEAU (`written.ts`) : un
 * exemple ouvert d'ici ou de la bibliothèque, un schéma, une séance. Il
 * proposait un tableau vide ou un exemple, et le tableau n'est plus vide.
 * Pas quand on touche le tableau : la carte partirait sous le doigt, et le
 * terrain changerait de taille au milieu d'un glisser (ADR 0020, suivi du
 * 21/11/2026).
 *
 * `read` est un paramètre pour les tests : l'application n'en a qu'une
 * instance, `useWelcome`.
 */
export function createWelcome(
  read: () => Omit<WelcomeSignals, 'owed'> = () => ({
    newcomer: useNews.getState().newcomer,
    used: usedBefore(newsStore.store.keys(), boardStore.getState().doc),
    mode: modeStored(),
    link: window.location.hash.length > 1,
  })
) {
  const store = create<WelcomeState>()(set => {
    const shown = welcomes({ owed: readOwed(), ...read() });
    writeOwed(shown);
    return {
      shown,
      close: () => {
        writeOwed(false);
        set({ shown: false });
      },
    };
  });
  onWrittenArrival(() => {
    if (store.getState().shown) store.getState().close();
  });
  return store;
}

export const useWelcome = createWelcome();
