import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { trackEvent } from '@mister-guiiug/dev-pwa-config/analytics';
import { ToastProvider } from '@mister-guiiug/dev-pwa-config/react/toast';
import { I18nProvider } from '../../i18n/index.ts';
import { resetUsageForTests } from '../../app/usage.ts';
import { createTactic, type Tactic } from '../board/model.ts';
import { boardStore } from '../board/store.ts';
import { SchemasScreen } from './SchemasScreen.tsx';
import { useSchemas } from './store.ts';

vi.mock('@mister-guiiug/dev-pwa-config/analytics', () => ({
  trackEvent: vi.fn(() => true),
}));

/**
 * Ce que ces tests figent : « PRÉSENTER », DEPUIS LA VIGNETTE (ADR 0045). Au
 * bord du bassin, le schéma s'ouvre au tableau et la présentation se lance —
 * par la demande des séances et du lien pour les joueurs (`state.present`) —,
 * et le brouillon qu'il remplace se rend (ADR 0008).
 */

const coupFranc: Tactic = {
  ...createTactic({
    id: '0f8b6c2e-1a3d-4e5f-8a9b-0c1d2e3f4a5b',
    name: 'Coup franc à droite',
    now: '2026-11-21T08:00:00.000Z',
  }),
};
const sortie: Tactic = createTactic({
  id: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
  name: 'Sortie de mur',
  now: '2026-11-22T08:00:00.000Z',
});

/** Où l'on arrive, et ce qu'on y demande. */
function Arrivee() {
  const { pathname, state } = useLocation();
  return (
    <p data-testid="arrivee">
      {pathname} {JSON.stringify(state)}
    </p>
  );
}

function rendre() {
  render(
    <I18nProvider>
      <ToastProvider>
        <MemoryRouter initialEntries={['/schemas']}>
          <Routes>
            <Route path="/schemas" element={<SchemasScreen />} />
            <Route path="*" element={<Arrivee />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </I18nProvider>
  );
}

const vignette = (name: string) =>
  within(screen.getByRole('heading', { name }).closest('li')!);

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('dwc_locale', 'fr');
  resetUsageForTests();
  vi.mocked(trackEvent).mockClear();
  useSchemas.setState({
    schemas: [coupFranc, sortie],
    outside: [],
    ready: true,
    error: null,
    load: async () => {},
  });
  // Un tableau vierge : rien à rendre.
  act(() =>
    boardStore.getState().load(createTactic({ id: 'vierge', name: '' }))
  );
});

afterEach(() => {
  localStorage.clear();
  useSchemas.setState({ schemas: [], outside: [], ready: false, error: null });
});

describe('« Présenter », depuis une vignette de la bibliothèque', () => {
  it('chaque vignette a son bouton, à côté d’« Ouvrir »', () => {
    rendre();
    for (const name of ['Coup franc à droite', 'Sortie de mur']) {
      const boutons = vignette(name)
        .getAllByRole('button')
        .map(bouton => bouton.textContent);
      expect(boutons).toEqual(expect.arrayContaining(['Ouvrir', 'Présenter']));
    }
  });

  it('ouvre le schéma au tableau et demande la présentation', async () => {
    const user = userEvent.setup();
    rendre();
    await user.click(
      vignette('Coup franc à droite').getByRole('button', {
        name: 'Présenter',
      })
    );
    expect(boardStore.getState().doc.id).toBe(coupFranc.id);
    // Le chemin des séances et du lien pour les joueurs.
    expect(screen.getByTestId('arrivee')).toHaveTextContent(
      '/ {"present":true}'
    );
  });

  it('« Ouvrir », lui, n’en demande pas', async () => {
    const user = userEvent.setup();
    rendre();
    await user.click(
      vignette('Sortie de mur').getByRole('button', { name: 'Ouvrir' })
    );
    expect(boardStore.getState().doc.id).toBe(sortie.id);
    expect(screen.getByTestId('arrivee')).toHaveTextContent('/ null');
  });

  it('un brouillon non enregistré se rend, comme à l’ouverture', async () => {
    const user = userEvent.setup();
    // Un travail que la bibliothèque n'a pas : jamais enregistré, et retouché
    // depuis sa création (la veille, pour que les deux dates diffèrent).
    act(() => {
      boardStore.getState().load(
        createTactic({
          id: 'brouillon',
          name: '',
          now: '2026-11-20T08:00:00.000Z',
        })
      );
      boardStore.getState().setName('Phase en cours');
    });
    rendre();
    await user.click(
      vignette('Coup franc à droite').getByRole('button', {
        name: 'Présenter',
      })
    );
    expect(boardStore.getState().doc.id).toBe(coupFranc.id);
    expect(
      screen.getByText('Le brouillon du tableau a été remplacé.')
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(boardStore.getState().doc.name).toBe('Phase en cours');
  });

  it('un tableau vierge se remplace sans rien dire', async () => {
    const user = userEvent.setup();
    rendre();
    await user.click(
      vignette('Sortie de mur').getByRole('button', { name: 'Présenter' })
    );
    expect(
      screen.queryByText('Le brouillon du tableau a été remplacé.')
    ).toBeNull();
  });

  it('la mesure dit d’où la présentation est partie', async () => {
    const user = userEvent.setup();
    rendre();
    await user.click(
      vignette('Sortie de mur').getByRole('button', { name: 'Présenter' })
    );
    expect(trackEvent).toHaveBeenCalledWith('consultation', {
      objet: 'presentation',
      origine: 'bibliotheque',
    });
  });
});
