import { useLocation, useNavigate } from 'react-router-dom';
import { useToast } from '@mister-guiiug/dev-pwa-config/react/toast';
import { createUuid } from '@mister-guiiug/dev-pwa-config/id';
import { useI18n } from '../../i18n/index.ts';
import {
  buildExample,
  lineAt,
  resolveExample,
  storyOf,
  type ExampleId,
  type ExampleStory,
} from '../board/examples.ts';
import { useUiMode } from '../board/mode.ts';
import { useReplaceDraft } from '../board/replaceDraft.tsx';
import { boardStore } from '../board/store.ts';
import { offerEffectif } from '../effectif/offer.ts';

/**
 * OUVRIR UN EXEMPLE DANS LE TABLEAU, d'où qu'on le demande : le choix de la
 * bibliothèque, ou l'accueil du premier lancement (ADR 0047). Un seul geste,
 * écrit une fois : l'exemple est construit dans la langue de l'écran, il
 * remplace le brouillon sans le perdre (ADR 0008), l'effectif lui est
 * proposé (ADR 0028), et l'on arrive sur le tableau.
 *
 * EN MODE SIMPLE, IL S'OUVRE EN SIX CONTRE SIX, comme un schéma neuf
 * (ADR 0020) : ni remplaçants, ni arbitres.
 */
export function useOpenExample(): (requested: string) => void {
  const { t, m } = useI18n();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const toast = useToast();
  const { mode } = useUiMode();
  /** Remplacer le brouillon, et pouvoir le rendre (ADR 0008). */
  const replaceDraft = useReplaceDraft();

  /**
   * Le nom, les consignes, les noms des lignes et les étiquettes d'un
   * exemple, dans la langue de l'écran.
   */
  const exampleStory = (id: ExampleId): ExampleStory => {
    const story = storyOf(m.schemas.examples[id] as Record<string, string>);
    return id === 'neutral'
      ? {
          ...story,
          notes: [
            t('schemas.exampleNote1'),
            t('schemas.exampleNote2'),
            t('schemas.exampleNote3'),
          ],
        }
      : story;
  };

  /**
   * Un exemple s'ouvre sur sa ligne principale ; un identifiant d'avant
   * (`resolveExample`) sur la ligne qu'il ouvrait — le coup franc « par
   * l'arrière » sur la variante de l'arrière.
   */
  return requested => {
    const ref = resolveExample(requested);
    if (!ref) return;
    replaceDraft(() => {
      const example = buildExample(ref.id, exampleStory(ref.id), {
        id: createUuid(),
        lite: mode === 'simple',
      });
      boardStore.getState().load(example);
      const line = lineAt(example, ref.line);
      if (line !== null) boardStore.getState().setLine(line);
      offerEffectif(example.id);
      toast.show(t('schemas.exampleOpened'), { tone: 'success' });
      // Depuis l'accueil, on y est déjà : pas une page de plus à remonter.
      if (pathname !== '/') void navigate('/');
    });
  };
}
