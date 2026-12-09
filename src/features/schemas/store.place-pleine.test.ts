import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetDeviceSpaceForTests } from '../../backend/device-space.ts';
import { createTactic } from '../board/model.ts';
import { useSeances } from '../seances/store.ts';
import { useSchemas } from './store.ts';

/**
 * Ce que ces tests figent : LA PLACE QUI MANQUE N'EST DITE QU'UNE FOIS, ET
 * TRADUITE (ADR 0048). L'alerte de l'application la dit dans la langue
 * choisie ; le bandeau des écrans ne doit pas la répéter avec le message
 * français de `DeviceFullError`.
 */

const plein = () =>
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('quota', 'QuotaExceededError');
  });

beforeEach(() => {
  localStorage.clear();
  resetDeviceSpaceForTests();
  useSchemas.setState({ schemas: [], error: null });
  useSeances.setState({ error: null });
});

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('place pleine : pas de bandeau en plus de l’alerte', () => {
  it('un schéma refusé revient en arrière sans écrire d’erreur', async () => {
    plein();
    const tactic = createTactic({
      id: 'a',
      name: 'Premier',
      now: '2026-12-09T08:00:00.000Z',
    });
    await expect(useSchemas.getState().save(tactic)).rejects.toThrow();
    expect(useSchemas.getState().schemas).toEqual([]);
    expect(useSchemas.getState().error).toBeNull();
  });

  it('une séance refusée n’écrit pas d’erreur', async () => {
    plein();
    useSeances.getState().create('s1', 'Mardi');
    await vi.waitFor(() =>
      expect(Storage.prototype.setItem).toHaveBeenCalled()
    );
    await new Promise(resolve => setTimeout(resolve, 10));
    expect(useSeances.getState().error).toBeNull();
  });
});
