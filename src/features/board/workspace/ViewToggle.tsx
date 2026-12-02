import { Box } from 'lucide-react';
import { Button } from '@mister-guiiug/dev-pwa-config/react/button';
import { useI18n } from '../../../i18n/index.ts';

interface Props {
  /** La vue 3D est-elle affichée ? */
  is3d: boolean;
  onToggle: () => void;
}

/**
 * LA 3D, D'UN BOUTON POSÉ SUR LE TERRAIN, à côté de « Calques » (ADR 0045).
 *
 * En mode simple, « Voir en 3D » était la onzième entrée du menu « ⋯ »
 * (ADR 0020) : il fallait savoir que la 3D existait pour aller l'y chercher.
 * Et sous 1 024 px, le choix de la vue du mode complet prenait une place dans
 * une rangée d'outils qui en manquait (430 px dans 343 au téléphone). Là où
 * il n'y a que deux vues, un bouton suffit : il nomme celle où il mène.
 *
 * Au téléphone, il se réduit à « 3D » ou « 2D », dans un carré de la taille
 * de « Calques ». Ces deux lettres figurent dans son nom (« Voir en 3D »,
 * « Revenir en 2D ») : ce qu'on lit est ce qu'entend un lecteur d'écran, et
 * ce que dit une commande vocale (WCAG 2.5.3).
 */
export function ViewToggle({ is3d, onToggle }: Props) {
  const { t } = useI18n();
  const label = is3d ? t('simple.view2d') : t('simple.view3d');
  return (
    <Button
      variant="secondary"
      size="sm"
      className="uwh-viewtoggle"
      aria-label={label}
      onClick={onToggle}
    >
      <Box size={16} aria-hidden="true" className="uwh-viewtoggle__icon" />
      <span className="uwh-layers__text">{label}</span>
      <span className="uwh-viewtoggle__short" aria-hidden="true">
        {is3d ? t('board.view2d') : t('board.view3d')}
      </span>
    </Button>
  );
}
