import { describe, expect, it, vi } from 'vitest';
import { createAccountNotes } from './notes-par-compte.ts';
import type { NotesRepository } from './ports.ts';

/**
 * Ce que ces tests figent : SANS COMPTE, LES NOTES RESTENT SUR L'APPAREIL
 * (ADR 0051). En production, le backend Supabase est retenu dès que ses deux
 * clés sont posées au build — pour tout le monde. Les notes allaient alors au
 * serveur même sans session : la RLS refusait la lecture (« permission denied
 * for table notes », affiché à chaque visiteur), et une note ajoutée n'allait
 * qu'à la file d'envoi.
 */

const repo = (nom: string): NotesRepository & { nom: string } => ({
  nom,
  load: vi.fn(async () => ({ notes: [] })),
  add: vi.fn(async () => {}),
  remove: vi.fn(async () => {}),
  clear: vi.fn(async () => {}),
  export: vi.fn(async () => nom),
  import: vi.fn(async () => ({ notes: [] })),
});

const note = {
  id: 'n1',
  text: 'Mur à gauche',
  createdAt: '2026-12-09T20:00:00.000Z',
};

describe('les notes suivent le compte ouvert sur l’appareil', () => {
  it('sans compte : chaque geste va à l’appareil, rien au serveur', async () => {
    const device = repo('appareil');
    const account = repo('compte');
    const notes = createAccountNotes({ device, account, owner: () => null });

    await notes.load();
    await notes.add(note);
    await notes.remove('n1');
    await notes.clear();
    expect(await notes.export()).toBe('appareil');
    await notes.import('{}');

    for (const geste of [
      'load',
      'add',
      'remove',
      'clear',
      'export',
      'import',
    ] as const) {
      expect(device[geste]).toHaveBeenCalledTimes(1);
      expect(account[geste]).not.toHaveBeenCalled();
    }
  });

  it('avec un compte : chaque geste va au compte', async () => {
    const device = repo('appareil');
    const account = repo('compte');
    const notes = createAccountNotes({ device, account, owner: () => 'u-1' });

    await notes.load();
    await notes.add(note);
    expect(await notes.export()).toBe('compte');
    expect(account.load).toHaveBeenCalledTimes(1);
    expect(account.add).toHaveBeenCalledWith(note);
    expect(device.load).not.toHaveBeenCalled();
    expect(device.add).not.toHaveBeenCalled();
  });

  it('le compte est relu à chaque geste : une connexion change la cible', async () => {
    const device = repo('appareil');
    const account = repo('compte');
    let owner: string | null = null;
    const notes = createAccountNotes({ device, account, owner: () => owner });

    await notes.load();
    owner = 'u-1';
    await notes.load();
    owner = null;
    await notes.load();
    expect(device.load).toHaveBeenCalledTimes(2);
    expect(account.load).toHaveBeenCalledTimes(1);
  });

  it('pin() fige la cible du geste : une connexion ne la change plus', async () => {
    const device = repo('appareil');
    const account = repo('compte');
    let owner: string | null = null;
    const notes = createAccountNotes({ device, account, owner: () => owner });

    const figee = notes.pin!();
    owner = 'u-1';
    await figee.remove('n1');
    expect(device.remove).toHaveBeenCalledWith('n1');
    expect(account.remove).not.toHaveBeenCalled();
  });
});
