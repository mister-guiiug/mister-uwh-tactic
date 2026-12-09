import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * Ce que ces tests figent : EN PRODUCTION, SANS COMPTE, LES NOTES NE PARTENT
 * PAS AU SERVEUR (ADR 0051).
 *
 * Relevé en ligne le 09/12/2026 : le backend Supabase est retenu pour tout
 * le monde dès que ses clés sont posées au build, et l'écran des notes
 * affichait « permission denied for table notes » à chaque visiteur sans
 * compte. Le backend est construit POUR DE VRAI en mode distant, comme dans
 * `purge-lecture.test.ts` : c'est le branchement qu'on vérifie.
 */
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.resetModules();
  localStorage.clear();
});

describe('les notes sans compte, en mode distant', () => {
  it('s’écrivent et se relisent sur l’appareil, sans toucher au client', async () => {
    localStorage.clear();
    vi.stubEnv('VITE_SUPABASE_URL', 'https://exemple.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'cle-anon-de-test');
    vi.resetModules();
    const { supabase } = await import('./supabase.ts');
    const client = vi
      .spyOn(supabase, 'getClient')
      .mockRejectedValue(new Error('permission denied for table notes'));
    const { backend, coverage } = await import('./index.ts');
    expect(coverage.kind).toBe('supabase');

    const note = {
      id: 'n1',
      text: 'Mur à gauche',
      createdAt: '2026-12-09T20:00:00.000Z',
    };
    await backend.notes.add(note);
    await expect(backend.notes.load()).resolves.toEqual({ notes: [note] });
    expect(await backend.notes.export()).toContain('Mur à gauche');
    expect(client).not.toHaveBeenCalled();
  });
});
