import {
  useEffect,
  useId,
  useRef,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { CircleDot, LandPlot, ListOrdered, Users } from 'lucide-react';
import { useI18n } from '../../../i18n/index.ts';
import { PanelHandle, type SheetState } from './PanelHandle.tsx';
import { PANEL_TABS, type PanelTab } from './panelTabs.ts';

export type { SheetState };

const ICONS: Record<PanelTab, ReactNode> = {
  step: <ListOrdered size={18} aria-hidden="true" />,
  token: <CircleDot size={18} aria-hidden="true" />,
  teams: <Users size={18} aria-hidden="true" />,
  pitch: <LandPlot size={18} aria-hidden="true" />,
};

interface Props {
  id?: string;
  tab: PanelTab;
  onTab: (tab: PanelTab) => void;
  /** Au téléphone, le panneau est une feuille du bas, à trois crans. */
  compact: boolean;
  sheet: SheetState;
  onSheet: (sheet: SheetState) => void;
  children: ReactNode;
}

/**
 * LE PANNEAU CONTEXTUEL : quatre onglets rangés par ce sur quoi ils agissent
 * — l'étape, le jeton, les équipes, le terrain (ADR 0046).
 *
 * À côté du terrain dès 768 px. Au téléphone, une FEUILLE DU BAS À CRANS
 * (`BottomSheet` d'Astryx, ADR 0017) : fermée, il n'en reste que la poignée,
 * une ligne qui dit l'étape et sa consigne (`PanelHandle`). La toucher ouvre
 * la feuille à mi-hauteur, sur l'onglet « Étape » — ce que la poignée
 * annonce ; les onglets ne paraissent qu'alors. Le terrain reste visible
 * au-dessus.
 *
 * Fermée, tout ce qui suit la poignée est `inert` : ce qu'on ne voit pas ne
 * prend pas le focus. Échap la referme et rend le focus à la poignée.
 *
 * Les onglets suivent le motif ARIA : flèches gauche et droite, Début et Fin,
 * un seul onglet dans l'ordre de tabulation.
 */
export function ContextPanel({
  id,
  tab,
  onTab,
  compact,
  sheet,
  onSheet,
  children,
}: Props) {
  const { t } = useI18n();
  const uid = useId().replace(/:/g, '');
  const list = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLButtonElement>(null);
  const tabId = (name: PanelTab) => `${uid}-tab-${name}`;
  const panelId = `${uid}-panel`;
  const contentId = `${uid}-content`;
  const closed = compact && sheet === 'peek';

  const onKey = (event: KeyboardEvent) => {
    const index = PANEL_TABS.indexOf(tab);
    const next =
      event.key === 'ArrowRight'
        ? (index + 1) % PANEL_TABS.length
        : event.key === 'ArrowLeft'
          ? (index - 1 + PANEL_TABS.length) % PANEL_TABS.length
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? PANEL_TABS.length - 1
              : -1;
    if (next < 0) return;
    event.preventDefault();
    const name = PANEL_TABS[next]!;
    onTab(name);
    list.current?.querySelector<HTMLElement>(`#${tabId(name)}`)?.focus();
  };

  // LA POIGNÉE DIT L'ÉTAPE, ELLE OUVRE SUR L'ÉTAPE : l'onglet resté ouvert la
  // dernière fois — « Jeton », dès qu'on a touché un joueur — ne répondrait
  // pas à « Ajouter une consigne ».
  const onHandle = (next: SheetState) => {
    if (sheet === 'peek' && next !== 'peek') onTab('step');
    onSheet(next);
  };

  // Échap, depuis la feuille ouverte : elle se referme, la poignée reprend
  // le focus.
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!compact || sheet === 'peek') return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (!section.current?.contains(event.target as Node)) return;
      onSheet('peek');
      handle.current?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [compact, sheet, onSheet]);

  return (
    <section
      ref={section}
      id={id}
      className="uwh-panel"
      aria-label={t('panel.label')}
      data-sheet={compact ? sheet : undefined}
    >
      {compact ? (
        <PanelHandle
          ref={handle}
          controls={contentId}
          sheet={sheet}
          onSheet={onHandle}
        />
      ) : null}
      <div id={contentId} className="uwh-panel__content" inert={closed}>
        <div
          ref={list}
          role="tablist"
          aria-label={t('panel.label')}
          className="uwh-panel__tabs"
        >
          {PANEL_TABS.map(name => (
            <button
              key={name}
              id={tabId(name)}
              type="button"
              role="tab"
              className="uwh-panel__tab"
              aria-selected={tab === name}
              aria-controls={panelId}
              tabIndex={tab === name ? 0 : -1}
              onClick={() => onTab(name)}
              onKeyDown={onKey}
            >
              {ICONS[name]}
              <span>{t(`panel.${name}`)}</span>
            </button>
          ))}
        </div>
        <div
          id={panelId}
          role="tabpanel"
          aria-labelledby={tabId(tab)}
          className="uwh-panel__body"
          tabIndex={0}
        >
          {children}
        </div>
      </div>
    </section>
  );
}
