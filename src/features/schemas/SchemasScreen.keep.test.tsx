import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '@mister-guiiug/dev-pwa-config/react/toast';
import { downloadJson } from '@mister-guiiug/dev-pwa-config/download';
import { I18nProvider } from '../../i18n/index.ts';
import { createTactic, type Tactic } from '../board/model.ts';
import { keepStore, useKeep } from './keep.ts';
import { KeepLine } from './KeepLine.tsx';
import { SchemasScreen } from './SchemasScreen.tsx';
import { useSchemas } from './store.ts';

vi.mock('@mister-guiiug/dev-pwa-config/download', async importOriginal => ({
  ...(await importOriginal<
    typeof import('@mister-guiiug/dev-pwa-config/download')
  >()),
  downloadJson: vi.fn(),
}));

/**
 * Ce que ces tests figent : « CES N SCHÉMAS NE VIVENT QUE DANS CE
 * NAVIGATEUR » PARAÎT AU SEUIL, SE FERME POUR UN PALIER, SE TAIT APRÈS UN
 * EXPORT, ET JAMAIS AVEC UN COMPTE (ADR 0049). L'écran est rendu sur un
 * magasin posé à la main ; les tests se jouent sans backend distant, le cas
 * de la CI et de qui ouvre l'application sans configuration.
 */

const many = (count: number): Tactic[] =>
  Array.from({ length: count }, (_, i) =>
    createTactic({
      id: `s${i}`,
      name: `Phase ${i + 1}`,
      now: '2026-12-01T08:00:00.000Z',
    })
  );

const LINE = /ne vivent que dans ce navigateur/;

function rendre() {
  return render(
    <I18nProvider>
      <ToastProvider>
        <MemoryRouter>
          <SchemasScreen />
        </MemoryRouter>
      </ToastProvider>
    </I18nProvider>
  );
}

beforeEach(() => {
  localStorage.setItem('dwc_locale', 'fr');
  keepStore.clear();
  useKeep.setState({ settled: 0 });
  vi.mocked(downloadJson).mockClear();
  useSchemas.setState({
    outside: [],
    account: false,
    ready: true,
    error: null,
    // L'écran relit au montage : la lecture ne doit rien changer ici.
    load: async () => {},
  });
});

afterEach(() => {
  localStorage.clear();
  useSchemas.setState({
    schemas: [],
    outside: [],
    account: false,
    ready: false,
    error: null,
  });
});

describe('la ligne « ne vivent que dans ce navigateur »', () => {
  it('ne paraît qu’à partir de cinq schémas', () => {
    useSchemas.setState({ schemas: many(4) });
    const { unmount } = rendre();
    expect(screen.queryByText(LINE)).not.toBeInTheDocument();
    unmount();

    useSchemas.setState({ schemas: many(5) });
    rendre();
    expect(
      screen.getByText('Ces 5 schémas ne vivent que dans ce navigateur.')
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Exporter' })).toBeVisible();
  });

  it('ne paraît pas avant que la liste soit lue', () => {
    useSchemas.setState({ schemas: many(8), ready: false });
    rendre();
    expect(screen.queryByText(LINE)).not.toBeInTheDocument();
  });

  // TROIS RENDUS DE L'ÉCRAN ENTIER, c'est ce que le test éprouve : 1,3 s seul,
  // plus de 5 s quand toute la suite tourne en parallèle — la limite par
  // défaut tombait selon l'ordre des fichiers, pas selon le code.
  it('fermée à un palier, revient au suivant', async () => {
    const user = userEvent.setup();
    useSchemas.setState({ schemas: many(6) });
    const { unmount } = rendre();

    await user.click(screen.getByRole('button', { name: 'Fermer le rappel' }));
    expect(screen.queryByText(LINE)).not.toBeInTheDocument();
    unmount();

    // Toujours sous 15 : rien, même rouverte.
    useSchemas.setState({ schemas: many(14) });
    const second = rendre();
    expect(screen.queryByText(LINE)).not.toBeInTheDocument();
    second.unmount();

    useSchemas.setState({ schemas: many(15) });
    rendre();
    expect(
      screen.getByText('Ces 15 schémas ne vivent que dans ce navigateur.')
    ).toBeInTheDocument();
  }, 15_000);

  it('un export prend toute la bibliothèque, et la ferme jusqu’au palier suivant', async () => {
    const user = userEvent.setup();
    useSchemas.setState({ schemas: many(7) });
    rendre();

    await user.click(screen.getByRole('button', { name: 'Exporter' }));
    expect(downloadJson).toHaveBeenCalledTimes(1);
    const [file, name] = vi.mocked(downloadJson).mock.calls[0]!;
    expect((file as { tactics: Tactic[] }).tactics).toHaveLength(7);
    expect(name).toMatch(/^schemas-.+\.json$/);
    expect(screen.queryByText(LINE)).not.toBeInTheDocument();
    expect(
      await screen.findByText(/Bibliothèque exportée/)
    ).toBeInTheDocument();
    expect(useKeep.getState().settled).toBe(5);
  });

  it('l’export du menu « ⋯ » la ferme aussi', async () => {
    const user = userEvent.setup();
    useSchemas.setState({ schemas: many(5) });
    rendre();

    await user.click(screen.getByRole('button', { name: 'Plus d’actions' }));
    await user.click(
      screen.getByRole('button', { name: 'Exporter la bibliothèque' })
    );
    expect(downloadJson).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(LINE)).not.toBeInTheDocument();
  });

  it('ne paraît jamais quand un compte est connecté', () => {
    useSchemas.setState({ schemas: many(60), account: true });
    rendre();
    expect(screen.queryByText(LINE)).not.toBeInTheDocument();
  });

  it('sans backend distant, ne propose pas de créer un compte', () => {
    useSchemas.setState({ schemas: many(5) });
    rendre();
    expect(screen.getByText(LINE)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Créer un compte' })
    ).not.toBeInTheDocument();
  });
});

describe('la ligne seule', () => {
  function line(canSignUp: boolean, onAccount = vi.fn()) {
    render(
      <I18nProvider>
        <MemoryRouter>
          <Routes>
            <Route
              path="/"
              element={
                <KeepLine
                  count={12}
                  canSignUp={canSignUp}
                  onExport={() => {}}
                  onAccount={onAccount}
                  onClose={() => {}}
                />
              }
            />
          </Routes>
        </MemoryRouter>
      </I18nProvider>
    );
    return onAccount;
  }

  it('avec le backend Supabase, propose aussi de créer un compte', async () => {
    const user = userEvent.setup();
    const onAccount = line(true);
    await user.click(screen.getByRole('button', { name: 'Créer un compte' }));
    expect(onAccount).toHaveBeenCalledTimes(1);
  });

  it('sans lui, seulement l’export', () => {
    line(false);
    expect(screen.getByRole('button', { name: 'Exporter' })).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Créer un compte' })
    ).not.toBeInTheDocument();
  });
});
