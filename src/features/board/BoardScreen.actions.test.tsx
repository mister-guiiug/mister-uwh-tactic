import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  configure,
  render,
  screen,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { trackEvent } from '@mister-guiiug/dev-pwa-config/analytics';
import { AuthProvider } from '@mister-guiiug/dev-pwa-config/react/auth-provider';
import { ToastProvider } from '@mister-guiiug/dev-pwa-config/react/toast';
import { I18nProvider } from '../../i18n/index.ts';
import { resetUsageForTests } from '../../app/usage.ts';
import { authAdapter } from '../../auth/index.ts';
import { BoardScreen } from './BoardScreen.tsx';
import { createTactic } from './model.ts';
import { boardStore } from './store.ts';

vi.mock('@mister-guiiug/dev-pwa-config/analytics', () => ({
  trackEvent: vi.fn(() => true),
}));

// LES FEUILLES VIENNENT D'UN MORCEAU CHARGÉ À LA DEMANDE : sous la charge de
// la suite entière, la seconde d'attente par défaut ne suffit pas toujours
// (relevé le 02/12/2026, comme pour la feuille des versions). L'attente est
// allongée ici seulement.
configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 30_000 });

/**
 * Ce que ces tests figent : CHAQUE GESTE A SA PLACE SUR LE TABLEAU
 * (ADR 0045) — « Présenter » d'un toucher, « Partager » dans sa feuille, un
 * menu « ⋯ » court, et la vue sur le terrain là où la rangée d'outils ne la
 * porte pas.
 */

/** L'écran, à la largeur voulue : jsdom ne sait rien d'une fenêtre. */
function monter({ large = false } = {}) {
  window.matchMedia = (query: string) =>
    ({
      // Les requêtes « au moins » répondent oui sur grand écran, les
      // requêtes « au plus » (le téléphone) oui sur petit.
      matches: query.includes('min-width') ? large : !large,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
  render(
    <I18nProvider>
      <AuthProvider adapter={authAdapter()}>
        <ToastProvider>
          <MemoryRouter>
            <BoardScreen />
          </MemoryRouter>
        </ToastProvider>
      </AuthProvider>
    </I18nProvider>
  );
}

const choisir = (mode: 'simple' | 'advanced') =>
  localStorage.setItem('mister-uwh-tactic:mode', JSON.stringify(mode));

const matchMediaAvant = window.matchMedia;

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('dwc_locale', 'fr');
  // Le guide de la première phase est passé : rien devant le terrain.
  localStorage.setItem('mister-uwh-tactic:guide-simple', 'true');
  choisir('advanced');
  resetUsageForTests();
  vi.mocked(trackEvent).mockClear();
  act(() => boardStore.getState().load(createTactic({ id: 'x', name: '' })));
});

afterEach(() => {
  cleanup();
  window.matchMedia = matchMediaAvant;
  localStorage.clear();
});

describe('« Présenter », sur le tableau', () => {
  it.each(['simple', 'advanced'] as const)(
    'en mode %s, un toucher lance la présentation',
    async mode => {
      const user = userEvent.setup();
      choisir(mode);
      monter();
      expect(screen.queryByRole('dialog', { name: 'Présenter' })).toBeNull();
      await user.click(screen.getByRole('button', { name: 'Présenter' }));
      const presentation = screen.getByRole('dialog', { name: 'Présenter' });
      await user.click(
        within(presentation).getByRole('button', {
          name: 'Quitter la présentation',
        })
      );
      expect(screen.queryByRole('dialog', { name: 'Présenter' })).toBeNull();
    }
  );

  it('la mesure dit d’où elle est partie : le tableau', async () => {
    const user = userEvent.setup();
    monter();
    await user.click(screen.getByRole('button', { name: 'Présenter' }));
    expect(trackEvent).toHaveBeenCalledWith('consultation', {
      objet: 'presentation',
      origine: 'tableau',
    });
  });
});

describe('« Partager » et le menu « ⋯ », depuis la barre', () => {
  it('« Partager » ouvre sa feuille, où est le lien pour les joueurs', async () => {
    const user = userEvent.setup();
    monter({ large: true });
    await user.click(screen.getByRole('button', { name: 'Partager' }));
    const feuille = await screen.findByRole('dialog', { name: 'Partager' });
    expect(
      within(feuille).getByRole('button', { name: /^Lien pour les joueurs/ })
    ).toBeInTheDocument();
  });

  it('« ⋯ » ne porte plus ni « Présenter » ni « Nouveau schéma »', async () => {
    const user = userEvent.setup();
    monter({ large: true });
    await user.click(screen.getByRole('button', { name: 'Plus d’actions' }));
    const menu = await screen.findByRole('dialog', { name: 'Plus d’actions' });
    const noms = within(menu)
      .getAllByRole('button')
      .map(bouton => bouton.textContent)
      .join(' · ');
    expect(noms).toContain('À toi de jouer');
    expect(noms).toContain('Mode simple');
    expect(noms).not.toContain('Présenter');
    expect(noms).not.toContain('Nouveau schéma');
  });

  it('au téléphone, « ⋯ » mène à « Partager » : une feuille à la fois', async () => {
    const user = userEvent.setup();
    monter();
    await user.click(screen.getByRole('button', { name: 'Plus d’actions' }));
    const menu = await screen.findByRole('dialog', { name: 'Plus d’actions' });
    await user.click(within(menu).getByRole('button', { name: /^Partager/ }));
    expect(
      await screen.findByRole('dialog', { name: 'Partager' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Plus d’actions' })).toBeNull();
  });
});

describe('le choix de la vue', () => {
  it('en mode simple, « Voir en 3D » est posé sur le terrain, près de « Calques »', () => {
    choisir('simple');
    monter({ large: true });
    const bouton = screen.getByRole('button', { name: 'Voir en 3D' });
    const calques = screen.getByRole('button', { name: 'Calques' });
    expect(bouton.closest('.uwh-stage__dock')).toBe(
      calques.closest('.uwh-stage__dock')
    );
    expect(screen.queryByRole('tablist', { name: 'Vue' })).toBeNull();
  });

  it('en mode complet sur grand écran, il est dans la rangée d’outils', () => {
    monter({ large: true });
    const vue = screen.getByRole('tablist', { name: 'Vue' });
    expect(vue.closest('.uwh-toolbar')).toBe(
      screen.getByRole('tablist', { name: 'Outil' }).closest('.uwh-toolbar')
    );
    expect(screen.queryByRole('button', { name: 'Voir en 3D' })).toBeNull();
  });

  it('en mode complet au téléphone, sur le terrain : la rangée garde ses outils', () => {
    monter();
    expect(
      screen.getByRole('button', { name: 'Voir en 3D' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('tablist', { name: 'Vue' })).toBeNull();
    expect(screen.getByRole('tablist', { name: 'Outil' })).toBeInTheDocument();
  });
});
