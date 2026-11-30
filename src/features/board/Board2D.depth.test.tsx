import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '../../i18n/index.ts';
import { Board2D, type Board2DLabels } from './Board2D.tsx';
import { createTactic, playerId, refereeId } from './model.ts';
import { boardStore } from './store.ts';
import { DepthCounter } from './workspace/DepthCounter.tsx';
import { SelectionBar } from './workspace/SelectionBar.tsx';
import { TeamDepthSection } from './panels/TeamDepthSection.tsx';
import { DEPTH } from '../../design/tokens.ts';

/**
 * Ce que ces tests figent (ADR 0042) : AU FOND, LE JETON EST PLEIN ET POSÉ
 * SUR SON OMBRE ; EN SURFACE, IL S'ÉCLAIRCIT ET UNE ONDE L'ENTOURE — sauf le
 * remplaçant ; le compteur « Au fond » dit le compte de l'étape, et se
 * masque ; « Plonger » et « Remonter » valent pour une sélection ou une
 * équipe entière, d'un seul pas à défaire.
 */

const labels: Board2DLabels = {
  pitch: 'Terrain',
  help: 'Aide',
  puck: 'Palet',
  player: p => `${p.team} ${p.number}`,
  referee: r => `arbitre ${r.number}`,
  formatDistance: m => `${m.toFixed(1)} m`,
};

const W = (n: number) => playerId('blanc', n);
const B = (n: number) => playerId('noir', n);

const token = (id: string) =>
  document.querySelector<SVGGElement>(`[data-token="${id}"]`)!;

/** Le corps dessiné du jeton : le groupe que l'éclaircissement voile. */
const bodyOpacity = (id: string) =>
  token(id).querySelector('[data-depth-body]')!.getAttribute('opacity');

const poses = () => boardStore.getState().tactic.steps[0]!.poses;

beforeEach(() => {
  localStorage.setItem('dwc_locale', 'fr');
  act(() =>
    boardStore
      .getState()
      .load(createTactic({ id: 't', name: '', now: '2026-11-30T00:00:00Z' }))
  );
  // Blanc 1 au fond ; tous les autres en surface, à l'engagement.
  act(() => boardStore.getState().setSurface(W(1), false));
});

afterEach(cleanup);

describe.each(['pawns', 'swimmers'] as const)(
  'le jeton, au fond ou en surface (%s)',
  variant => {
    it('au fond : plein, posé sur son ombre, sans onde', () => {
      render(<Board2D labels={labels} variant={variant} />);
      const deep = token(W(1));
      expect(deep).toHaveAttribute('data-depth', 'bottom');
      expect(deep.querySelector('[data-depth-shadow]')).not.toBeNull();
      expect(deep.querySelector('[data-depth-ripple]')).toBeNull();
      expect(bodyOpacity(W(1))).toBeNull();
    });

    it('en surface : éclairci, une onde autour, sans ombre', () => {
      render(<Board2D labels={labels} variant={variant} />);
      const up = token(W(2));
      expect(up).toHaveAttribute('data-depth', 'surface');
      expect(up.querySelector('[data-depth-shadow]')).toBeNull();
      expect(up.querySelector('[data-depth-ripple]')).not.toBeNull();
      expect(bodyOpacity(W(2))).toBe(String(DEPTH.surfaceOpacity));
    });

    it('le remplaçant, hors du jeu, n’a pas d’onde', () => {
      render(<Board2D labels={labels} variant={variant} />);
      const bench = token(W(7));
      expect(bench).toHaveAttribute('data-depth', 'surface');
      expect(bench.querySelector('[data-depth-ripple]')).toBeNull();
    });
  }
);

const counter = () =>
  render(
    <I18nProvider>
      <DepthCounter />
    </I18nProvider>
  );

describe('le compteur « Au fond »', () => {
  it('dit le compte de l’étape, en pastilles et en toutes lettres', () => {
    act(() => boardStore.getState().setSurface(B(3), false));
    counter();
    expect(
      screen.getByText('Au fond à cette étape : Blancs 1, Noirs 1.')
    ).toBeInTheDocument();
    const chips = document.querySelectorAll('.uwh-depth__team');
    expect(
      [...chips].map(c => [c.getAttribute('data-team'), c.textContent])
    ).toEqual([
      ['blanc', '1'],
      ['noir', '1'],
    ]);
  });

  it('suit le geste : une équipe qui plonge se compte aussitôt', () => {
    counter();
    act(() => boardStore.getState().setSurfaces([W(2), W(3)], false));
    expect(
      screen.getByText('Au fond à cette étape : Blancs 3, Noirs 0.')
    ).toBeInTheDocument();
  });

  it('se masque dans « Calques », et tait une équipe absente de l’eau', () => {
    act(() => boardStore.getState().setCount('noir', 0));
    const { unmount } = counter();
    expect(document.querySelectorAll('.uwh-depth__team')).toHaveLength(1);
    unmount();
    act(() => boardStore.getState().setDisplay({ bottomCount: false }));
    counter();
    expect(document.querySelector('[data-depth-counter]')).toBeNull();
  });
});

describe('plonger ou remonter à plusieurs', () => {
  const bar = () =>
    render(
      <I18nProvider>
        <SelectionBar onDetails={() => {}} />
      </I18nProvider>
    );

  it('la barre propose « Plonger », puis « Remonter », pour toute la sélection', async () => {
    act(() => {
      boardStore.getState().select(W(2));
      boardStore.getState().select(W(3), true);
      boardStore.getState().select(refereeId(1), true);
    });
    bar();
    await userEvent.click(screen.getByRole('button', { name: 'Plonger' }));
    expect([W(2), W(3)].map(id => poses()[id]!.surface)).toEqual([
      false,
      false,
    ]);
    expect(poses()[refereeId(1)]!.surface).toBeUndefined();
    await userEvent.click(screen.getByRole('button', { name: 'Remonter' }));
    expect([W(2), W(3)].map(id => poses()[id]!.surface)).toEqual([true, true]);
    act(() => boardStore.getState().undo());
    expect([W(2), W(3)].map(id => poses()[id]!.surface)).toEqual([
      false,
      false,
    ]);
  });

  it('un joueur seul garde son bouton de profondeur ; un groupe sans joueur n’a rien', () => {
    act(() => boardStore.getState().select(W(2)));
    const { unmount } = bar();
    expect(screen.queryByRole('button', { name: 'Plonger' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Sous l’eau' })).toBeVisible();
    unmount();
    act(() => {
      boardStore.getState().select(refereeId(1));
      boardStore.getState().select(refereeId(2), true);
    });
    bar();
    expect(
      screen.queryByRole('button', { name: /^(Plonger|Remonter)$/ })
    ).toBeNull();
  });

  it('dans « Équipes », toute une équipe plonge puis remonte, remplaçants exclus', async () => {
    render(
      <I18nProvider>
        <TeamDepthSection />
      </I18nProvider>
    );
    const blancs = screen.getByRole('group', { name: 'Blancs' });
    const remonte = screen.getByRole('button', {
      name: 'Toute l’équipe remonte (Noirs)',
    });
    expect(remonte).toBeDisabled();
    await userEvent.click(
      screen.getByRole('button', { name: 'Toute l’équipe plonge (Blancs)' })
    );
    expect(
      [1, 2, 3, 4, 5, 6].every(n => poses()[W(n)]!.surface === false)
    ).toBe(true);
    expect(poses()[W(7)]!.surface).toBe(true);
    expect(poses()[B(1)]!.surface).toBe(true);
    expect(blancs).toContainElement(
      screen.getByRole('button', { name: 'Toute l’équipe plonge (Blancs)' })
    );
    expect(
      screen.getByRole('button', { name: 'Toute l’équipe plonge (Blancs)' })
    ).toBeDisabled();
    act(() => boardStore.getState().undo());
    expect(poses()[W(2)]!.surface).toBe(true);
    expect(poses()[W(1)]!.surface).toBe(false);
  });
});
