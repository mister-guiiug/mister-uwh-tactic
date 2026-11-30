import { WavesArrowDown, WavesArrowUp } from 'lucide-react';
import { Button } from '@mister-guiiug/dev-pwa-config/react/button';
import { useI18n } from '../../../i18n/index.ts';
import { groupDepthAction } from '../depth.ts';
import { boardStore, useBoard } from '../store.ts';

interface Props {
  variant: 'ghost' | 'outline';
}

/**
 * PLONGER OU REMONTER À PLUSIEURS (ADR 0042). Une sélection multiple perdait
 * le bouton de profondeur : il fallait reprendre les joueurs un à un. Le
 * bouton dit le geste qu'il fera — « Plonger » dès qu'un joueur est en
 * surface, « Remonter » s'ils sont tous au fond — et ne paraît pas quand la
 * sélection n'a personne à faire plonger (arbitres, remplaçants, palet).
 *
 * La barre posée sur le terrain (téléphone) et l'inspecteur (grand écran) le
 * partagent : la règle est écrite une fois, dans `depth.ts`.
 */
export function GroupDepthButton({ variant }: Props) {
  const { t } = useI18n();
  const tactic = useBoard(s => s.tactic);
  const step = useBoard(s => s.step);
  const selected = useBoard(s => s.selected);
  const extra = useBoard(s => s.extra);
  const ids = selected ? [selected, ...extra] : [];
  const action = groupDepthAction(tactic, step, ids);
  if (!action) return null;
  const dive = action === 'dive';
  const Icon = dive ? WavesArrowDown : WavesArrowUp;
  return (
    <Button
      variant={variant}
      onClick={() => boardStore.getState().setSurfaces(ids, !dive)}
    >
      <Icon size={18} aria-hidden="true" />
      {dive ? t('board.dive') : t('board.surfaceUp')}
    </Button>
  );
}
