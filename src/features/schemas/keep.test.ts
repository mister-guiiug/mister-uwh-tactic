import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createKeep, palierOf, PALIERS, remindAt, SEUIL } from './keep.ts';

/** La clé du socle : le préfixe de l'application, collé à la clé. */
const KEY = 'mister-uwh-tacticrappel-export';

const stored = () =>
  JSON.parse(localStorage.getItem(KEY) ?? 'null') as {
    v: number;
    data: { settled: number };
  } | null;

beforeEach(() => localStorage.clear());
afterEach(() => localStorage.clear());

/**
 * Ce que ces tests figent : LA LIGNE PARAÎT AU SEUIL, UNE FOIS PAR PALIER,
 * ET JAMAIS AVEC UN COMPTE (ADR 0049).
 */
describe('les paliers de la ligne « ne vivent que dans ce navigateur »', () => {
  it('commencent à 5, puis 15, 40 et 100', () => {
    expect(SEUIL).toBe(5);
    expect(PALIERS).toEqual([5, 15, 40, 100]);
    expect(palierOf(0)).toBe(0);
    expect(palierOf(4)).toBe(0);
    expect(palierOf(5)).toBe(5);
    expect(palierOf(14)).toBe(5);
    expect(palierOf(15)).toBe(15);
    expect(palierOf(39)).toBe(15);
    expect(palierOf(40)).toBe(40);
    expect(palierOf(250)).toBe(100);
  });

  it('sous le seuil, rien', () => {
    expect(remindAt({ count: 4, account: false, settled: 0 })).toBeNull();
    expect(remindAt({ count: 5, account: false, settled: 0 })).toBe(5);
  });

  it('réglée à un palier, elle attend le suivant', () => {
    expect(remindAt({ count: 14, account: false, settled: 5 })).toBeNull();
    expect(remindAt({ count: 15, account: false, settled: 5 })).toBe(15);
    expect(remindAt({ count: 39, account: false, settled: 15 })).toBeNull();
    expect(remindAt({ count: 40, account: false, settled: 15 })).toBe(40);
    // Après le dernier palier, elle ne revient plus.
    expect(remindAt({ count: 500, account: false, settled: 100 })).toBeNull();
  });

  it('un palier sauté ne la fait paraître qu’une fois, au plus haut', () => {
    // Un import de 20 schémas d'un coup : le palier 15, pas le 5 puis le 15.
    expect(remindAt({ count: 20, account: false, settled: 0 })).toBe(15);
  });

  it('avec un compte, jamais', () => {
    expect(remindAt({ count: 5, account: true, settled: 0 })).toBeNull();
    expect(remindAt({ count: 120, account: true, settled: 0 })).toBeNull();
  });
});

describe('le magasin de la ligne', () => {
  it('rien de réglé sur un appareil neuf, et rien d’écrit', () => {
    expect(createKeep().getState().settled).toBe(0);
    expect(stored()).toBeNull();
  });

  it('un palier réglé tient au rechargement', () => {
    createKeep().getState().settle(5);
    expect(stored()).toEqual({ v: 1, data: { settled: 5 } });
    expect(createKeep().getState().settled).toBe(5);
  });

  it('ne revient jamais en arrière', () => {
    const keep = createKeep();
    keep.getState().settle(15);
    // Un export après des suppressions, à 6 schémas : le palier 15 reste.
    keep.getState().settle(5);
    expect(keep.getState().settled).toBe(15);
    expect(stored()?.data.settled).toBe(15);
  });

  it('un export sous le seuil n’écrit rien', () => {
    createKeep().getState().settle(0);
    expect(stored()).toBeNull();
  });

  it('une valeur illisible retombe sur rien de réglé', () => {
    localStorage.setItem(KEY, JSON.stringify({ v: 1, data: { settled: -3 } }));
    expect(createKeep().getState().settled).toBe(0);
  });
});
