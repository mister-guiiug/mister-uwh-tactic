import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { muteCapture } from '../../test/jsdom.ts';
import { Board2D, type Board2DLabels } from './Board2D.tsx';
import { boardStore } from './store.ts';
import { createTactic, playerId } from './model.ts';

const W1 = playerId('blanc', 1);
const W3 = playerId('blanc', 3);

const labels: Board2DLabels = {
  pitch: 'Terrain',
  help: 'Aide',
  puck: 'Palet',
  player: p => `${p.team} ${p.number}`,
  referee: r => `arbitre ${r.number}`,
  formatDistance: m => `${m.toFixed(1)} m`,
};

const state = () => boardStore.getState();
const step = (index: number) => state().tactic.steps[index]!;
const svg = (container: HTMLElement) => container.querySelector('svg')!;

/**
 * Ce que ces tests figent : L'OUTIL « PASSE » S'ACCROCHE AU PALET
 * (ADR 0041). Parti près du palet, le trait en part dès le premier point ;
 * arrivé sur un joueur, il lui transmet le palet et l'écran le dit. Parti
 * loin, il reste un dessin libre.
 */
describe('l’outil « Passe » au tableau', () => {
  // jsdom ne calcule pas de matrice d'écran : un pixel vaut un mètre.
  beforeEach(() => {
    const identity = { inverse: () => identity };
    Object.defineProperty(SVGElement.prototype, 'getScreenCTM', {
      configurable: true,
      value: () => identity,
    });
    muteCapture();
    vi.stubGlobal(
      'DOMPoint',
      class {
        constructor(
          readonly x = 0,
          readonly y = 0
        ) {}
        matrixTransform() {
          return { x: this.x, y: this.y };
        }
      }
    );
    state().load(createTactic({ id: 't', name: '' }));
    state().move(W1, { x: 10, y: 7.5 });
    state().setCarrier(W1);
    state().move(W3, { x: 16, y: 7.5 });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('parti près du palet, le trait en part ; arrivé sur un joueur, il transmet', () => {
    const onPass = vi.fn();
    const { container } = render(
      <Board2D labels={labels} tool="pass" onPass={onPass} />
    );
    const puck = step(0).puck;
    fireEvent.pointerDown(svg(container), {
      clientX: puck.x - 0.8,
      clientY: puck.y + 0.6,
    });
    fireEvent.pointerMove(svg(container), { clientX: 14, clientY: 7.6 });
    // L'aperçu part déjà du palet, pas du doigt.
    const preview = container.querySelector('path[marker-end]');
    expect(preview?.getAttribute('d')).toMatch(
      new RegExp(`^M ${puck.x} ${puck.y} `)
    );
    fireEvent.pointerMove(svg(container), { clientX: 16.3, clientY: 7.4 });
    fireEvent.pointerUp(svg(container), { clientX: 16.3, clientY: 7.4 });

    expect(onPass).toHaveBeenCalledWith(
      expect.objectContaining({ passer: W1, receiver: W3, step: 1 })
    );
    expect(step(0).arrows[0]).toMatchObject({ kind: 'pass', from: puck });
    expect(step(1).carrier).toBe(W3);
  });

  it('parti loin du palet, le trait reste un dessin libre', () => {
    const onPass = vi.fn();
    const { container } = render(
      <Board2D labels={labels} tool="pass" onPass={onPass} />
    );
    fireEvent.pointerDown(svg(container), { clientX: 4, clientY: 3 });
    fireEvent.pointerMove(svg(container), { clientX: 16, clientY: 7.5 });
    fireEvent.pointerUp(svg(container), { clientX: 16, clientY: 7.5 });
    expect(onPass).not.toHaveBeenCalled();
    expect(step(0).arrows[0]).toEqual({
      kind: 'pass',
      from: { x: 4, y: 3 },
      to: { x: 16, y: 7.5 },
    });
    expect(state().tactic.steps).toHaveLength(1);
  });
});
