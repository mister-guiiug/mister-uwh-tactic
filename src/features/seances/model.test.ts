import { describe, expect, it } from 'vitest';
import {
  SEANCE_LIMITS,
  createSeance,
  seanceSchema,
  seancesSnapshotSchema,
  seancesWithBilan,
  withBilan,
  type Seance,
} from './model.ts';

/**
 * Ce que ces tests figent : LE BILAN EST UN CHAMP FACULTATIF ET BORNÉ DU
 * DOCUMENT DE LA SÉANCE (ADR 0050). Une séance enregistrée avant lui reste
 * valide ; un bilan trop long est refusé, comme une consigne trop longue.
 */

const NOW = '2026-12-09T10:00:00.000Z';

describe('le bilan d’une séance', () => {
  it('une séance enregistrée sans bilan reste valide', () => {
    // La forme exacte d'une séance d'avant le bilan, telle que l'appareil et
    // la colonne `data` de `seances` la gardent.
    const avant = {
      id: 's1',
      name: 'Mardi',
      items: [{ schemaId: 'a', minutes: 5, note: '' }],
      updatedAt: NOW,
    };
    expect(seanceSchema.parse(avant)).toEqual(avant);
    expect(seancesSnapshotSchema.safeParse({ seances: [avant] }).success).toBe(
      true
    );
  });

  it('accepte un bilan et sa date', () => {
    const seance = {
      ...createSeance('s1', 'Mardi', NOW),
      bilan: 'Les relais ont tenu.\nLa sortie de mur reste lente.',
      bilanAt: NOW,
    };
    expect(seanceSchema.parse(seance)).toEqual(seance);
  });

  it('refuse un bilan au-delà de la borne', () => {
    const base = createSeance('s1', 'Mardi', NOW);
    expect(SEANCE_LIMITS.bilan).toBe(2000);
    expect(
      seanceSchema.safeParse({ ...base, bilan: 'x'.repeat(2000) }).success
    ).toBe(true);
    expect(
      seanceSchema.safeParse({ ...base, bilan: 'x'.repeat(2001) }).success
    ).toBe(false);
  });

  it('withBilan borne, date, et retire le bilan vidé avec sa date', () => {
    const base = createSeance('s1', 'Mardi', NOW);
    const ecrit = withBilan(base, 'y'.repeat(2500), NOW);
    expect(ecrit.bilan).toHaveLength(2000);
    expect(ecrit.bilanAt).toBe(NOW);
    const vide = withBilan(ecrit, '', '2026-12-10T10:00:00.000Z');
    expect(vide).toEqual(base);
    expect('bilan' in vide).toBe(false);
    expect('bilanAt' in vide).toBe(false);
  });

  it('les séances qui ont un bilan, la plus récemment écrite d’abord', () => {
    const seance = (id: string, extra: Partial<Seance>): Seance => ({
      ...createSeance(id, id, '2026-12-01T10:00:00.000Z'),
      ...extra,
    });
    const liste = [
      seance('ancien', { bilan: 'a', bilanAt: '2026-12-02T10:00:00.000Z' }),
      seance('sans', {}),
      seance('blanc', { bilan: '   ', bilanAt: '2026-12-08T10:00:00.000Z' }),
      // Retouchée plus tard, mais son bilan est plus vieux : l'instant du
      // bilan compte, pas celui de la séance.
      seance('retouche', {
        bilan: 'b',
        bilanAt: '2026-12-01T12:00:00.000Z',
        updatedAt: '2026-12-09T10:00:00.000Z',
      }),
      seance('recent', { bilan: 'c', bilanAt: '2026-12-05T10:00:00.000Z' }),
    ];
    expect(seancesWithBilan(liste).map(s => s.id)).toEqual([
      'recent',
      'ancien',
      'retouche',
    ]);
  });
});
