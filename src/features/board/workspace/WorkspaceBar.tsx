import { Link } from 'react-router-dom';
import {
  ChevronRight,
  Ellipsis,
  Presentation,
  Redo2,
  Save,
  Share2,
  Undo2,
} from 'lucide-react';
import { Button } from '@mister-guiiug/dev-pwa-config/react/button';
import { useI18n } from '../../../i18n/index.ts';
import { boardStore, useBoard } from '../store.ts';
import type { SaveState } from '../saveState.ts';

interface Props {
  saveState: SaveState;
  onSave: () => void;
  /** La présentation, d'un geste (ADR 0045). */
  onPresent: () => void;
  /** La feuille « Partager ». */
  onShare: () => void;
  /** Le menu court « ⋯ ». */
  onMenu: () => void;
}

/**
 * LA BARRE DU SCHÉMA : son nom, où il en est, et un bouton par moment de
 * l'application — annuler et enregistrer quand on PRÉPARE, « Présenter »
 * quand on MONTRE, « Partager » quand on TRANSMET —, et le reste sous « ⋯ ».
 *
 * Avant la refonte, le nom était un champ de formulaire à libellé, suivi de
 * six boutons sur deux lignes ; le tableau commençait à 396 px sur un
 * téléphone (audit UX du 18/11/2026). Le nom est désormais le titre, éditable
 * en place ; l'état d'enregistrement se lit dessous, au lieu de ne se savoir
 * qu'en ouvrant la bibliothèque.
 *
 * C'EST LA SEULE BARRE DU TABLEAU (ADR 0017) : l'en-tête de l'application
 * s'y efface. Dès 768 px, elle porte le fil « Schémas › », d'où l'on vient
 * et où l'on retourne.
 *
 * « PRÉSENTER » EST ICI, À TOUTES LES TAILLES (ADR 0045). C'est LE geste du
 * bord du bassin, et il était au troisième groupe du menu « ⋯ », sous le pli
 * au téléphone (relevé du 02/12/2026).
 *
 * AU TÉLÉPHONE, QUATRE PLACES ET PAS UNE DE PLUS : à 375 px, le titre garde
 * ses 151 px, et il reste 192 px, soit quatre cibles de 44 px. « Présenter »
 * prend celle de « Rétablir » : le geste le plus rare de la barre cède au
 * geste du bord du bassin. « Rétablir » et « Partager » passent sous « ⋯ »
 * (`ActionsMenu`), cachés ici par la feuille de style ; dès 768 px, les deux
 * sont dans la barre.
 *
 * UN BOUTON RÉDUIT À SON ICÔNE GARDE SON NOM : le mot est masqué par la
 * feuille de style, et `aria-label` le redit. Le texte visible et le nom
 * accessible sont le même mot (WCAG 2.5.3).
 */
export function WorkspaceBar({
  saveState,
  onSave,
  onPresent,
  onShare,
  onMenu,
}: Props) {
  const { t } = useI18n();
  const name = useBoard(s => s.tactic.name);
  const pristine = useBoard(s => s.tactic.updatedAt === s.tactic.createdAt);
  const canUndo = useBoard(s => s.past.length > 0);
  const canRedo = useBoard(s => s.future.length > 0);
  const actions = boardStore.getState();

  const status =
    saveState === 'saved'
      ? t('board.statusSaved')
      : saveState === 'dirty'
        ? t('board.statusDirty')
        : saveState === 'draft' && !pristine
          ? t('board.statusDraft')
          : '';

  return (
    <div className="uwh-bar">
      <nav className="uwh-bar__crumb" aria-label={t('board.breadcrumb')}>
        <Link to="/schemas">{t('nav.schemas')}</Link>
        <ChevronRight size={16} aria-hidden="true" />
      </nav>
      {/* Le bloc entier est la cible : 32 px de champ, mais 48 avec la
          ligne d'état, qu'un toucher envoie aussi au champ. */}
      <label className="uwh-bar__title">
        <input
          className="uwh-bar__name"
          aria-label={t('board.schemaName')}
          placeholder={t('board.untitled')}
          value={name}
          maxLength={60}
          onChange={event => actions.setName(event.target.value)}
        />
        <span
          className="uwh-bar__status"
          data-state={saveState}
          aria-live="polite"
        >
          {status}
        </span>
      </label>
      <Button
        variant="ghost"
        iconOnly
        aria-label={t('board.undo')}
        title={t('board.undoKeys')}
        disabled={!canUndo}
        onClick={actions.undo}
      >
        <Undo2 size={20} aria-hidden="true" />
      </Button>
      <Button
        variant="ghost"
        iconOnly
        className="uwh-bar__redo"
        aria-label={t('board.redo')}
        title={t('board.redoKeys')}
        disabled={!canRedo}
        onClick={actions.redo}
      >
        <Redo2 size={20} aria-hidden="true" />
      </Button>
      <Button
        variant="outline"
        className="uwh-bar__action uwh-bar__present"
        aria-label={t('board.present')}
        title={t('board.presentHint')}
        onClick={onPresent}
      >
        <Presentation size={18} aria-hidden="true" />
        <span className="uwh-bar__action-text" aria-hidden="true">
          {t('board.present')}
        </span>
      </Button>
      <Button
        variant="secondary"
        className="uwh-bar__action uwh-bar__share"
        aria-label={t('board.share')}
        aria-haspopup="dialog"
        onClick={onShare}
      >
        <Share2 size={18} aria-hidden="true" />
        <span className="uwh-bar__action-text" aria-hidden="true">
          {t('board.share')}
        </span>
      </Button>
      <Button
        variant={saveState === 'saved' ? 'outline' : 'primary'}
        className="uwh-bar__save"
        aria-label={t('board.save')}
        onClick={onSave}
      >
        <Save size={18} aria-hidden="true" />
        <span className="uwh-bar__save-text" aria-hidden="true">
          {t('board.save')}
        </span>
      </Button>
      <Button
        variant="ghost"
        iconOnly
        aria-label={t('board.more')}
        aria-haspopup="dialog"
        onClick={onMenu}
      >
        <Ellipsis size={22} aria-hidden="true" />
      </Button>
    </div>
  );
}
