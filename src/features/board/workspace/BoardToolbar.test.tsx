import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '../../../i18n/index.ts';
import { BoardToolbar } from './BoardToolbar.tsx';
import { ViewToggle } from './ViewToggle.tsx';

interface Options {
  showView?: boolean;
  allowBoth?: boolean;
  view?: '2d' | '3d' | 'both';
}

function monter({
  showView = true,
  allowBoth = false,
  view = '2d',
}: Options = {}) {
  const onView = vi.fn();
  render(
    <I18nProvider>
      <BoardToolbar
        view={view}
        onView={onView}
        showView={showView}
        allowBoth={allowBoth}
        show2d={view !== '3d'}
        show3d={view !== '2d'}
        tool="select"
        onTool={() => {}}
        camera="tribune"
        onCamera={() => {}}
        zoneShape="rect"
        onZoneShape={() => {}}
      />
    </I18nProvider>
  );
  return onView;
}

const rangee = () => document.querySelector<HTMLElement>('.uwh-toolbar')!;

/**
 * LA LARGEUR QU'IL FAUDRAIT À CHAQUE FORME, et celle qu'on a : jsdom ne met
 * rien en page, on lui dit ce qu'un navigateur mesurerait. La rangée lit
 * `scrollWidth` après avoir posé chaque forme à l'essai.
 */
function mesurer(besoin: Record<string, number>, place: number) {
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(
    function (this: HTMLElement) {
      // Repliée, rien ne déborde : la mesure doit se faire sur une rangée.
      if (this.dataset.wraps !== undefined) return 0;
      return besoin[this.dataset.density ?? ''] ?? 0;
    }
  );
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(place);
}

/**
 * Le relevé du 02/12/2026, en français, pour la vue à trois choix et les six
 * outils : 840 px le mot entier, 741 le mot court ; les deux formes serrées
 * tiennent dans les 528 px que laisse un écran de 1 024.
 */
const BESOIN = { full: 840, short: 741, stacked: 506, icons: 470 };

beforeEach(() => localStorage.setItem('dwc_locale', 'fr'));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/**
 * Ce que ces tests figent : LA VUE ET LES OUTILS, SUR UNE RANGÉE (ADR 0045).
 * La rangée prend la forme la plus lisible qui tient dans sa largeur, et le
 * nom d'un outil ne change pas avec sa forme.
 */
describe('la rangée d’outils', () => {
  it('la vue est dans la rangée, avant les outils', () => {
    monter();
    const listes = screen.getAllByRole('tablist');
    expect(listes.map(l => l.getAttribute('aria-label'))).toEqual([
      'Vue',
      'Outil',
    ]);
    expect(listes.every(l => l.parentElement === rangee())).toBe(true);
  });

  it('« Côte à côte » n’y est que sur un écran large', async () => {
    const user = userEvent.setup();
    monter();
    expect(screen.queryByRole('tab', { name: 'Côte à côte' })).toBeNull();
    cleanup();
    const onView = monter({ allowBoth: true });
    await user.click(screen.getByRole('tab', { name: 'Côte à côte' }));
    expect(onView).toHaveBeenCalledWith('both');
  });

  it('sans la vue (elle est sur le terrain), les outils restent', () => {
    monter({ showView: false });
    expect(screen.queryByRole('tablist', { name: 'Vue' })).toBeNull();
    expect(screen.getByRole('tablist', { name: 'Outil' })).toBeInTheDocument();
  });

  it('assez de place : le mot entier', () => {
    mesurer(BESOIN, 900);
    monter();
    expect(rangee()).toHaveAttribute('data-density', 'full');
    expect(rangee()).not.toHaveAttribute('data-wraps');
  });

  it('784 px, la rangée d’un écran de 1 280 : le mot court, sans se replier', () => {
    mesurer(BESOIN, 784);
    monter();
    expect(rangee()).toHaveAttribute('data-density', 'short');
    expect(rangee()).not.toHaveAttribute('data-wraps');
  });

  it('528 px, celle d’un écran de 1 024 : le mot sous l’icône', () => {
    mesurer(BESOIN, 528);
    monter();
    expect(rangee()).toHaveAttribute('data-density', 'stacked');
  });

  it('plus étroit encore : l’icône seule, qui dit son nom au survol', () => {
    mesurer(BESOIN, 480);
    monter();
    expect(rangee()).toHaveAttribute('data-density', 'icons');
    const outil = screen.getByRole('tab', { name: 'Sélectionner' });
    expect(outil.querySelector('.uwh-seg')).toHaveAttribute(
      'title',
      'Sélectionner'
    );
  });

  it('rien ne tient : le mot sous l’icône, et la rangée se replie ou défile', () => {
    mesurer(BESOIN, 300);
    monter();
    expect(rangee()).toHaveAttribute('data-density', 'stacked');
    expect(rangee()).toHaveAttribute('data-wraps');
  });

  it('le nom d’un outil est son mot entier, quelle que soit la forme', () => {
    for (const place of [900, 784, 528, 480]) {
      mesurer(BESOIN, place);
      monter();
      for (const name of ['Sélectionner', 'Déplacement', 'Passe', 'Flick']) {
        expect(screen.getByRole('tab', { name })).toBeInTheDocument();
      }
      cleanup();
      vi.restoreAllMocks();
    }
  });
});

/**
 * Ce que ces tests figent : LA 3D D'UN GESTE, sur le terrain (ADR 0045). Le
 * bouton nomme la vue où il mène, et ses deux lettres figurent dans son nom.
 */
describe('le bouton de vue posé sur le terrain', () => {
  const monterBouton = (is3d: boolean) => {
    const onToggle = vi.fn();
    render(
      <I18nProvider>
        <ViewToggle is3d={is3d} onToggle={onToggle} />
      </I18nProvider>
    );
    return onToggle;
  };

  it('en 2D, « Voir en 3D » ; en 3D, « Revenir en 2D »', async () => {
    const user = userEvent.setup();
    const onToggle = monterBouton(false);
    await user.click(screen.getByRole('button', { name: 'Voir en 3D' }));
    expect(onToggle).toHaveBeenCalledTimes(1);
    cleanup();
    monterBouton(true);
    expect(
      screen.getByRole('button', { name: 'Revenir en 2D' })
    ).toBeInTheDocument();
  });

  it('ce qu’on lit au téléphone figure dans le nom (WCAG 2.5.3)', () => {
    for (const is3d of [false, true]) {
      monterBouton(is3d);
      const bouton = screen.getByRole('button');
      const court = bouton.querySelector('.uwh-viewtoggle__short')!;
      expect(court).toHaveAttribute('aria-hidden', 'true');
      expect(bouton.getAttribute('aria-label')).toContain(court.textContent);
      cleanup();
    }
  });
});
