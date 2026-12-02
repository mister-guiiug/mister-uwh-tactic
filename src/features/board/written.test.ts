import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTactic } from './model.ts';
import { boardStore } from './store.ts';
import { isWritten, onWrittenArrival } from './written.ts';

beforeEach(() => localStorage.clear());
afterEach(() => localStorage.clear());

/**
 * Ce que ces tests figent : UNE PHASE « ARRIVE ÉCRITE » quand le tableau
 * change de document et que celui-ci porte déjà quelque chose (ADR 0047).
 */
describe('une phase arrivée déjà écrite', () => {
  it('un nom, plusieurs étapes ou des variantes ; pas un tableau vierge', () => {
    const vierge = createTactic({ id: 'a', name: '' });
    expect(isWritten(vierge)).toBe(false);
    expect(isWritten({ ...vierge, name: 'Sortie de mur' })).toBe(true);
    expect(
      isWritten({ ...vierge, steps: [vierge.steps[0]!, vierge.steps[0]!] })
    ).toBe(true);
    expect(isWritten({ ...vierge, variants: [] })).toBe(true);
  });

  it('se signale à l’arrivée, et son identifiant est gardé sur l’appareil', () => {
    const arrivees: string[] = [];
    const stop = onWrittenArrival(doc => arrivees.push(doc.id));
    boardStore.getState().load(createTactic({ id: 'recue', name: 'Reçue' }));
    // Un tableau remis à neuf, puis retouché : rien n'arrive.
    boardStore.getState().reset();
    boardStore.getState().setName('La mienne');
    stop();
    expect(arrivees).toEqual(['recue']);
    expect(
      JSON.parse(localStorage.getItem('mister-uwh-tactic:phase-recue')!)
    ).toBe('recue');
  });
});
