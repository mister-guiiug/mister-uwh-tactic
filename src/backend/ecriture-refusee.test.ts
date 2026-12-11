import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  onDeviceFull,
  reportDeviceFull,
  reportDraftWritten,
  resetDeviceSpaceForTests,
  type DeviceFull,
} from './device-space.ts';
import { createLocalBackend } from './local.ts';
import { effectifStore } from '../features/effectif/store.ts';
import { matchStore } from '../features/match/store.ts';
import { newsStore } from '../features/nouveautes/store.ts';
import { keepStore } from '../features/schemas/keep.ts';
import { defaultPitchStore } from '../features/board/store.ts';

/**
 * Ce que ces tests figent : LES MAGASINS QUI ÉCRIVAIENT SANS REGARDER LE
 * DISENT (ADR 0048, socle 6.42.0). Leur appelant ne lit pas le booléen de
 * `save` ; c'est `onWriteError` qui prévient l'écran. Les notes, geste
 * voulu, à chaque fois ; le reste une fois par épisode.
 */

const plein = () =>
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('quota', 'QuotaExceededError');
  });

const recus: DeviceFull[] = [];
let desabonner: () => void = () => {};

beforeEach(() => {
  localStorage.clear();
  resetDeviceSpaceForTests();
  recus.length = 0;
  desabonner = onDeviceFull(event => recus.push(event));
});

afterEach(() => {
  vi.restoreAllMocks();
  desabonner();
  localStorage.clear();
});

const note = (id: string) => ({
  id,
  text: `Note ${id}`,
  createdAt: '2026-12-11T08:00:00.000Z',
});

describe('les notes sans compte', () => {
  it('une note refusée se dit, et la suivante aussi', async () => {
    const backend = createLocalBackend();
    plein();
    await backend.notes.add(note('n1'));
    await backend.notes.add(note('n2'));
    expect(recus).toEqual([{ what: 'note' }, { what: 'note' }]);
  });

  it('un import refusé rejette, et se dit', async () => {
    const backend = createLocalBackend();
    await backend.notes.add(note('n1'));
    const fichier = await backend.notes.export();
    localStorage.clear();
    plein();
    await expect(backend.notes.import(fichier ?? '')).rejects.toThrow();
    expect(recus.map(r => r.what)).toContain('note');
  });
});

describe('les autres données : une fois par épisode', () => {
  const magasins = {
    effectif: () => effectifStore.save(effectifStore.load()),
    match: () => matchStore.save(matchStore.load()),
    'Quoi de neuf': () => newsStore.save({ seen: 'lot' }),
    'rappel d’export': () => keepStore.save({ settled: 5 }),
    'bassin par défaut': () => defaultPitchStore.save(defaultPitchStore.load()),
  };

  for (const [nom, ecrire] of Object.entries(magasins)) {
    it(`${nom} : le refus se dit`, () => {
      plein();
      expect(ecrire()).toBe(false);
      expect(recus).toEqual([{ what: 'donnees' }]);
    });
  }

  it('se tait dans l’épisode, reparle quand la place revient', () => {
    plein();
    effectifStore.save(effectifStore.load());
    matchStore.save(matchStore.load());
    expect(recus).toEqual([{ what: 'donnees' }]);
    reportDraftWritten();
    effectifStore.save(effectifStore.load());
    expect(recus).toEqual([{ what: 'donnees' }, { what: 'donnees' }]);
  });
});

describe('personne n’écoute encore', () => {
  it('un refus au chargement d’un module n’ouvre pas l’épisode', () => {
    desabonner();
    reportDeviceFull({ what: 'donnees' });
    desabonner = onDeviceFull(event => recus.push(event));
    reportDeviceFull({ what: 'brouillon' });
    expect(recus).toEqual([{ what: 'brouillon' }]);
  });
});
