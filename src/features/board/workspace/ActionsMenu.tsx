import { useState } from 'react';
import { Redo2, Share2, Shield, SlidersHorizontal, Target } from 'lucide-react';
import { Sheet } from '@mister-guiiug/dev-pwa-config/react/sheet';
import { useI18n } from '../../../i18n/index.ts';
import { useLineLabel } from '../lineLabel.ts';
import { LearnSheet } from '../learn/LearnSheet.tsx';
import type { Tactic } from '../model.ts';
import { usePlaceDefense } from '../panels/usePlaceDefense.ts';
import { boardStore, useBoard } from '../store.ts';
import { MenuItem } from './MenuItem.tsx';
import { ShareSheet } from './ShareSheet.tsx';

/** Les deux feuilles de la barre : « Partager », et le menu court « ⋯ ». */
export type ActionsSheet = 'share' | 'more';

interface Props {
  /** La feuille ouverte, s'il y en a une. */
  sheet: ActionsSheet | null;
  onSheet: (sheet: ActionsSheet | null) => void;
  /** La vue 3D est-elle affichée (sa vidéo s'enregistre depuis elle) ? */
  has3d: boolean;
  onPrint: () => void;
  /** Le mode du tableau (ADR 0020), et de quoi en changer. */
  simple: boolean;
  onMode: () => void;
  /**
   * AU TÉLÉPHONE, la barre n'a que quatre places à côté du titre : ni
   * « Partager » ni « Rétablir » n'y tiennent, et le menu les porte.
   */
  compact: boolean;
}

/**
 * LES DEUX FEUILLES DE LA BARRE DU SCHÉMA (ADR 0045), dans le même morceau
 * chargé à la demande : « Partager » (`ShareSheet`), et le menu court « ⋯ ».
 *
 * « ⋯ » GARDE CE QUI N'A PAS D'AUTRE PLACE : « À toi de jouer », le
 * changement de mode et, en mode simple seulement, l'adversaire qui réagit
 * (le mode complet l'a dans l'onglet « Équipes », ADR 0032). Il portait
 * treize actions, en six groupes, sur deux écrans de téléphone (relevé du
 * 02/12/2026) ; ce qui en est parti a désormais sa place :
 *
 * - « Présenter » est un bouton de la barre ;
 * - le partage a sa feuille ;
 * - la 3D du mode simple est un bouton posé sur le terrain ;
 * - « Nouveau schéma » quitte le tableau : la bibliothèque (« Créer un
 *   schéma ») et la palette le gardent.
 */
export function ActionsMenu({
  sheet,
  onSheet,
  has3d,
  onPrint,
  simple,
  onMode,
  compact,
}: Props) {
  const { t } = useI18n();
  const tactic = useBoard(s => s.tactic);
  const canRedo = useBoard(s => s.future.length > 0);
  const placeDefense = usePlaceDefense();
  /**
   * « À TOI DE JOUER » (ADR 0022) : le schéma et la sélection, figés au
   * toucher. Le jeu travaille sur cette copie ; il ne charge rien dans le
   * tableau, qui enregistrerait la partie dans le brouillon.
   */
  const [learning, setLearning] = useState<{
    tactic: Tactic;
    selected: string | null;
  } | null>(null);
  const steps = tactic.steps.length;
  // Sur une variante, le jeu prend la ligne affichée (ADR 0027), et le dit.
  const lineName = useLineLabel();
  const onLine = (hint: string) =>
    lineName ? `${hint} ${t('variants.onLine', { line: lineName })}` : hint;

  const close = () => onSheet(null);
  /** Ferme le menu, PUIS agit : une feuille ne s'ouvre pas sur une autre. */
  const then = (action: () => void) => () => {
    close();
    action();
  };

  return (
    <>
      <Sheet
        open={sheet === 'more'}
        title={t('board.more')}
        onClose={close}
        // Sur grand écran, au pointeur, la feuille se pose sous le bouton
        // « ⋯ » au lieu du centre de l'écran (`DropdownMenu` adaptatif
        // d'Astryx) ; elle garde son comportement de boîte : focus, Échap.
        className="uwh-actions-sheet"
      >
        <ul className="uwh-menu">
          {compact ? (
            <MenuItem
              icon={<Share2 size={20} />}
              label={t('board.share')}
              hint={t('board.shareHint')}
              onClick={() => onSheet('share')}
            />
          ) : null}
          {/* Rien à rétablir, pas d'entrée : le menu reste court. */}
          {compact && canRedo ? (
            <MenuItem
              icon={<Redo2 size={20} />}
              label={t('board.redo')}
              onClick={then(() => boardStore.getState().redo())}
            />
          ) : null}
          {/* Une phase d'une seule étape n'a rien à apprendre : l'entrée
              reste, grisée, et dit pourquoi. */}
          <MenuItem
            icon={<Target size={20} />}
            label={t('learn.action')}
            hint={steps > 1 ? onLine(t('learn.hint')) : t('learn.oneStep')}
            disabled={steps < 2}
            onClick={then(() => {
              const { tactic: current, selected } = boardStore.getState();
              setLearning({ tactic: current, selected });
            })}
          />
          <MenuItem
            icon={<SlidersHorizontal size={20} />}
            label={simple ? t('simple.toAdvanced') : t('simple.toSimple')}
            hint={t('simple.modeHint')}
            onClick={then(onMode)}
          />
        </ul>
        {/* LE MODE SIMPLE N'A PAS D'ONGLETS (ADR 0020), et c'est lui qui
            laisse le plus souvent l'autre équipe à son mur : l'adversaire
            qui réagit (ADR 0032) y est sous « ⋯ », avec la phrase qui dit
            ce qu'il est. */}
        {simple ? (
          <>
            <h3 className="uwh-menu__group" id="uwh-menu-defense">
              {t('defense.title')}
            </h3>
            <p className="uwh-menu__hint m-0" id="uwh-menu-defense-hint">
              {t('defense.hint')}
            </p>
            <ul
              className="uwh-menu"
              aria-labelledby="uwh-menu-defense"
              aria-describedby="uwh-menu-defense-hint"
            >
              <MenuItem
                icon={<Shield size={20} />}
                label={t('defense.black')}
                disabled={tactic.counts.noir === 0}
                onClick={then(() => placeDefense('noir'))}
              />
              <MenuItem
                icon={<Shield size={20} />}
                label={t('defense.white')}
                disabled={tactic.counts.blanc === 0}
                onClick={then(() => placeDefense('blanc'))}
              />
            </ul>
          </>
        ) : null}
      </Sheet>
      <ShareSheet
        open={sheet === 'share'}
        onClose={close}
        has3d={has3d}
        onPrint={onPrint}
      />
      {learning ? (
        <LearnSheet
          tactic={learning.tactic}
          selected={learning.selected}
          onClose={() => setLearning(null)}
        />
      ) : null}
    </>
  );
}
