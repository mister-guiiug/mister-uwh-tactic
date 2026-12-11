import { z } from 'zod';
import { create } from 'zustand';
import { createVersionedStore } from '@mister-guiiug/dev-pwa-config/versioned-store';
import { alertOnRefusal } from '../../backend/device-space.ts';

/**
 * « CES SCHÉMAS NE VIVENT QUE DANS CE NAVIGATEUR » (ADR 0049) : une ligne de
 * la bibliothèque, quand la perdre commencerait à coûter.
 *
 * Sans compte, la bibliothèque tient dans le `localStorage` de CE navigateur,
 * qu'une vingtaine d'applications de la même origine partagent : effacer les
 * données du navigateur, ou changer de téléphone, l'efface. Rien ne le disait.
 *
 * LES PALIERS. La ligne paraît à 5 schémas : en dessous, on essaie encore
 * l'application, et un schéma perdu se redessine en une minute ; à 5, c'est
 * une bibliothèque, une heure de travail. Fermée, elle se tait jusqu'au
 * palier suivant — 15, 40, puis 100 —, chacun deux à trois fois le précédent :
 * ce qui serait perdu a grandi d'autant, et la ligne revient de plus en plus
 * rarement. Après 100, elle ne revient plus : qui l'a fermée quatre fois a
 * entendu.
 */
export const PALIERS = [5, 15, 40, 100] as const;

/** Le seuil : en dessous, la ligne ne paraît jamais. */
export const SEUIL = PALIERS[0];

/** Le plus haut palier atteint par `count` schémas ; 0 sous le seuil. */
export function palierOf(count: number): number {
  let atteint = 0;
  for (const palier of PALIERS) if (count >= palier) atteint = palier;
  return atteint;
}

/**
 * LE PALIER À RAPPELER, ou `null` : aucun avec un compte — la bibliothèque
 * est alors celle du compte, gardée chez Supabase —, aucun sous le seuil,
 * aucun tant que le palier atteint est déjà réglé (fermé, ou exporté).
 */
export function remindAt({
  count,
  account,
  settled,
}: {
  count: number;
  account: boolean;
  settled: number;
}): number | null {
  if (account) return null;
  const palier = palierOf(count);
  return palier > settled ? palier : null;
}

/** Ce qui est gardé : le dernier palier réglé, 0 si aucun. */
export const keepSchema = z.object({
  settled: z.number().int().nonnegative(),
});
export type Keep = z.infer<typeof keepSchema>;

/**
 * SUR L'APPAREIL, sous le préfixe de l'application collé à la clé
 * (`mister-uwh-tacticrappel-export`) : l'origine est partagée par toute la
 * famille. Le nom ne commence par aucune des `TRACES` de « Quoi de neuf »
 * (`nouveautes/model.ts`) : il n'en a pas besoin, l'appareil qui l'écrit a
 * déjà cinq schémas.
 */
export const keepStore = createVersionedStore<Keep>({
  store: 'mister-uwh-tactic',
  key: 'rappel-export',
  version: 1,
  validate: data => keepSchema.parse(data),
  seed: () => ({ settled: 0 }),
  onWriteError: alertOnRefusal('donnees'),
});

interface KeepState {
  /** Le dernier palier réglé. */
  settled: number;
  /** Fermer, ou exporter : `palier` est réglé, la ligne attend le suivant. */
  settle: (palier: number) => void;
}

/** L'état de la ligne ; `settled` relu du magasin à la création. */
export function createKeep() {
  return create<KeepState>()(set => ({
    settled: keepStore.load().settled,
    settle: palier =>
      set(state => {
        // Jamais en arrière : un export à 6 schémas, après une fermeture à
        // 15 puis des suppressions, ne rouvre pas le palier 15. Et rien
        // d'écrit pour rien — un export sous le seuil ne règle aucun palier.
        if (palier <= state.settled) return state;
        keepStore.save({ settled: palier });
        return { settled: palier };
      }),
  }));
}

export const useKeep = createKeep();
