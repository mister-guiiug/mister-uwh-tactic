import { useRef, type PointerEvent, type Ref } from 'react';
import { ChevronUp } from 'lucide-react';
import { useI18n } from '../../../i18n/index.ts';
import { useBoard } from '../store.ts';
import { noteExcerpt } from './noteExcerpt.ts';

/** Les crans de la feuille, au téléphone (ADR 0017). */
export type SheetState = 'peek' | 'half' | 'full';
const CRANS: SheetState[] = ['peek', 'half', 'full'];

interface Props {
  ref?: Ref<HTMLButtonElement>;
  /** Ce que la poignée ouvre : les onglets et leur contenu. */
  controls: string;
  sheet: SheetState;
  onSheet: (sheet: SheetState) => void;
}

/**
 * LA POIGNÉE DE LA FEUILLE, AU TÉLÉPHONE (ADR 0046) : une ligne qui dit
 * l'étape en cours et le début de sa consigne — « Étape 3 / 5 · Le pivot
 * droit transmet… » —, ou invite à l'écrire. La toucher ouvre la feuille ;
 * les onglets ne paraissent qu'alors.
 *
 * Fermée, la feuille montrait une rangée de cinq onglets, posée sur les
 * quatre entrées de la barre basse : neuf cibles voisines qui se
 * ressemblaient (relevé du 02/12/2026).
 *
 * Un bouton, nommé par ce qu'il affiche (WCAG 2.5.3) : `aria-expanded` dit
 * si la feuille est ouverte, le nom ne change pas. Elle se glisse aussi, un
 * cran par geste franc.
 */
export function PanelHandle({ ref, controls, sheet, onSheet }: Props) {
  const { t } = useI18n();
  const step = useBoard(s => s.step);
  const total = useBoard(s => s.tactic.steps.length);
  const note = useBoard(s => s.tactic.steps[s.step]?.note ?? '');
  const drag = useRef<number | null>(null);
  const dragged = useRef(false);
  const excerpt = noteExcerpt(note);

  const onDown = (event: PointerEvent<HTMLButtonElement>) => {
    drag.current = event.clientY;
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const onUp = (event: PointerEvent<HTMLButtonElement>) => {
    if (drag.current === null) return;
    const dy = event.clientY - drag.current;
    drag.current = null;
    if (Math.abs(dy) <= 24) return;
    const at = CRANS.indexOf(sheet);
    dragged.current = true;
    onSheet(CRANS[dy < 0 ? Math.min(at + 1, 2) : Math.max(at - 1, 0)]!);
  };
  // Un toucher, Entrée, Espace, un lecteur d'écran : le clic bascule — sauf
  // celui qui suit un glissé, déjà traité.
  const onClick = () => {
    if (dragged.current) {
      dragged.current = false;
      return;
    }
    onSheet(sheet === 'peek' ? 'half' : 'peek');
  };

  return (
    <button
      ref={ref}
      type="button"
      className="uwh-panel__handle"
      aria-expanded={sheet !== 'peek'}
      aria-controls={controls}
      onPointerDown={onDown}
      onPointerUp={onUp}
      onPointerCancel={() => (drag.current = null)}
      onClick={onClick}
    >
      <span className="uwh-panel__summary">
        <strong>{t('board.stepOf', { step: step + 1, total })}</strong>
        {' · '}
        {excerpt === '' ? (
          <span className="uwh-panel__invite">{t('panel.addNote')}</span>
        ) : (
          excerpt
        )}
      </span>
      <ChevronUp size={18} aria-hidden="true" className="uwh-panel__chevron" />
    </button>
  );
}
