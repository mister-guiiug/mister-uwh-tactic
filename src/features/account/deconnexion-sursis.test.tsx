import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { NotesRepository } from '../../backend/ports.ts';

/**
 * Ce que ces tests figent : LE SURSIS D'UNE NOTE PART AVANT LA SESSION
 * (ADR 0051). Relevé par Bugbot sur la #52 : soldé au changement de compte,
 * donc APRÈS la déconnexion, l'effacement partait sans session ; la base le
 * refusait, et la note revenait à la connexion suivante.
 *
 * Le backend est construit POUR DE VRAI en mode distant ; seule la session
 * est simulée (le contexte d'authentification du socle).
 */

const journal: string[] = [];
const signOut = vi.fn(async () => {
  journal.push('déconnexion');
});

vi.mock('@mister-guiiug/dev-pwa-config/react/auth-provider', async orig => ({
  ...(await orig<
    typeof import('@mister-guiiug/dev-pwa-config/react/auth-provider')
  >()),
  useAuthContext: () => ({
    ready: true,
    signedIn: true,
    user: { email: 'coach@example.test' },
    session: null,
    signIn: vi.fn(),
    signInWithOtp: vi.fn(),
    signOut,
  }),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.resetModules();
  localStorage.clear();
  journal.length = 0;
  signOut.mockClear();
});

async function enModeDistant() {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://exemple.supabase.co');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'cle-anon-de-test');
  vi.resetModules();
  const backend = await import('../../backend/index.ts');
  expect(backend.coverage.kind).toBe('supabase');
  const notes = await import('../notes/store.ts');
  return { ...backend, ...notes };
}

describe('se déconnecter avec une note en sursis', () => {
  it('l’effacement part vers sa cible, PUIS la session s’en va', async () => {
    const { backend, useNotes, notesSync } = await enModeDistant();
    const figee: NotesRepository = {
      ...backend.notes,
      remove: vi.fn(async () => {
        journal.push('effacement');
      }),
    };
    vi.spyOn(backend.notes, 'pin').mockReturnValue(figee);
    vi.spyOn(notesSync!, 'settled').mockImplementation(async () => {
      journal.push('file vidée');
      return true;
    });
    useNotes.setState({
      notes: [
        { id: 'n1', text: 'Mur à gauche', createdAt: '2026-12-09T20:00:00Z' },
      ],
      ready: true,
    });
    useNotes.getState().remove('n1');

    const { AccountScreen } = await import('./AccountScreen.tsx');
    const { I18nProvider } = await import('../../i18n/index.ts');
    render(
      <MemoryRouter>
        <I18nProvider>
          <AccountScreen />
        </I18nProvider>
      </MemoryRouter>
    );
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Se déconnecter' }));

    await vi.waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
    expect(journal).toEqual(['effacement', 'file vidée', 'déconnexion']);
    expect(useNotes.getState().pending).toBeNull();
  });

  it('une file qui ne se vide pas ne retient pas la déconnexion', async () => {
    const { notesSync, settleNotesBeforeSignOut } = await enModeDistant();
    const attendre = vi.spyOn(notesSync!, 'settled');

    await expect(settleNotesBeforeSignOut(20)).resolves.toBeUndefined();
    // L'échéance est celle qu'on passe : la file ne retient pas plus.
    expect(attendre).toHaveBeenCalledWith(20);
  });
});
