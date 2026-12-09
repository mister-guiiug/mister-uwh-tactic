import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DeviceFullError,
  deviceUsage,
  onDeviceFull,
  reportDeviceFull,
  reportDraftWritten,
  resetDeviceSpaceForTests,
  type DeviceFull,
} from './device-space.ts';
import { createLocalBackend, schemaShelves } from './local.ts';
import { versionsOf } from './versions.ts';
import { createTactic } from '../features/board/model.ts';
import { createSeance } from '../features/seances/model.ts';

/**
 * Ce que ces tests figent : UNE ÉCRITURE QUI N'A PAS PRIS SE SAIT (ADR 0048).
 * Le `localStorage` que la famille partage peut être plein : `setItem` lève
 * `QuotaExceededError`, le socle l'avale, et le port le dit quand même.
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

const schema = (id: string, name: string) =>
  createTactic({ id, name, now: '2026-12-09T08:00:00.000Z' });

describe('l’étagère rend le refus du stockage', () => {
  it('true quand la bibliothèque est écrite', () => {
    expect(schemaShelves.device.save([schema('a', 'Premier')])).toBe(true);
  });

  it('false quand le stockage est plein', () => {
    plein();
    expect(schemaShelves.device.save([schema('a', 'Premier')])).toBe(false);
  });
});

describe('le port local, quand la place manque', () => {
  it('un schéma : rejette, ne garde rien, ne note aucune version', async () => {
    const backend = createLocalBackend();
    await backend.schemas.save(schema('a', 'Premier'));
    const revu = { ...schema('a', 'Premier, revu'), updatedAt: '2026-12-10' };
    plein();
    await expect(backend.schemas.save(revu)).rejects.toBeInstanceOf(
      DeviceFullError
    );
    vi.restoreAllMocks();
    expect((await backend.schemas.list()).map(s => s.name)).toEqual([
      'Premier',
    ]);
    expect(versionsOf(null, 'a')).toEqual([]);
    expect(recus).toEqual([{ what: 'schema', tactic: revu }]);
  });

  it('une séance : rejette, et le dit comme une séance', async () => {
    plein();
    const error = await createLocalBackend()
      .seances.save(createSeance('s1', 'Mardi'))
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DeviceFullError);
    expect((error as DeviceFullError).what).toBe('seance');
    expect(recus).toEqual([{ what: 'seance' }]);
  });
});

describe('le brouillon n’alerte qu’une fois', () => {
  it('une fois par épisode, puis de nouveau après une écriture réussie', () => {
    reportDeviceFull({ what: 'brouillon' });
    reportDeviceFull({ what: 'brouillon' });
    reportDeviceFull({ what: 'brouillon' });
    expect(recus).toHaveLength(1);
    reportDraftWritten();
    reportDeviceFull({ what: 'brouillon' });
    expect(recus).toHaveLength(2);
  });

  it('se tait si un enregistrement vient de le dire ; un schéma, jamais', () => {
    reportDeviceFull({ what: 'schema' });
    reportDeviceFull({ what: 'brouillon' });
    reportDeviceFull({ what: 'schema' });
    expect(recus.map(e => e.what)).toEqual(['schema', 'schema']);
  });
});

describe('deviceUsage — la place occupée', () => {
  it('compte les clés de l’application, et tout ce que l’origine garde', () => {
    localStorage.setItem('mister-uwh-tacticschemas', 'x'.repeat(1000));
    localStorage.setItem('autre-app', 'y'.repeat(500));
    const usage = deviceUsage();
    expect(usage.app).toBe(('mister-uwh-tacticschemas'.length + 1000) * 2);
    expect(usage.origin).toBe(usage.app + ('autre-app'.length + 500) * 2);
  });
});
