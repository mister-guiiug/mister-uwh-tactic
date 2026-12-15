import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '@mister-guiiug/dev-pwa-config/react/auth-provider';
import { ToastProvider } from '@mister-guiiug/dev-pwa-config/react/toast';
import { I18nProvider } from './i18n/index.ts';
import { authAdapter } from './auth/index.ts';
import { Shell } from './App.tsx';
import { stubMedia } from './test/jsdom.ts';

/*
 * L'ONGLET COURANT, SOUS LE CHEMIN DE GITHUB PAGES.
 *
 * La barre basse compare les `href` de ses entrées, relatifs au routeur, au
 * chemin courant. Sans `navCurrentPath`, elle lit `window.location.pathname`,
 * qui vaut `/mister-uwh-tactic/` une fois déployé là où l'entrée vaut `/` : aucun
 * onglet n'était actif en ligne, jamais en développement ni en e2e, servis sous
 * `/`. Relevé le 03/10/2026 sur miss-devises, née de ce squelette.
 *
 * Le test place donc jsdom SOUS LA BASE, comme le navigateur déployé. Sans ce
 * geste, `location.pathname` vaut `/` et l'accueil serait trouvé par hasard.
 */
const BASE = '/mister-uwh-tactic';

function monterSous(chemin: string) {
  window.history.replaceState(null, '', `${BASE}${chemin}`);
  render(
    <I18nProvider>
      {/* Les fournisseurs de `main.tsx` que les écrans lisent : la session et
          les notifications. `authAdapter()` rend `null` sans backend distant,
          le fournisseur reste alors en mode local. */}
      <AuthProvider adapter={authAdapter()}>
        <ToastProvider>
          <MemoryRouter basename={BASE} initialEntries={[`${BASE}${chemin}`]}>
            <Shell />
          </MemoryRouter>
        </ToastProvider>
      </AuthProvider>
    </I18nProvider>
  );
  const barre = within(
    screen.getByRole('navigation', { name: 'Navigation principale' })
  );
  // Une expression régulière, pas une chaîne : le socle ajoute « Page
  // actuelle » au nom accessible de l'entrée courante.
  return (nom: RegExp) => barre.getByRole('link', { name: nom });
}

beforeEach(() => {
  localStorage.clear();
  // Sans locale stockée, jsdom rapporte `en-US` et la barre parle anglais.
  localStorage.setItem('dwc_locale', 'fr');
});

const matchMedia = window.matchMedia;

afterEach(() => {
  cleanup();
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  window.matchMedia = matchMedia;
});

describe('sous un basename, la barre dit où l’on est', () => {
  // Au téléphone : aucune requête du grand écran ne répond oui, donc la
  // barre basse et ses quatre entrées, pas le rail du bureau.
  beforeEach(() => stubMedia());

  it('marque « Tableau » comme page actuelle sur l’accueil', () => {
    const entree = monterSous('/');

    expect(entree(/^Tableau/)).toHaveAttribute('aria-current', 'page');
  });

  it('marque « Plus », et plus l’accueil, sur les réglages qu’il range', () => {
    const entree = monterSous('/reglages');

    expect(entree(/^Plus/)).toHaveAttribute('aria-current', 'page');
    // L'accueil est `end: true` : il ne doit pas rester allumé sous un
    // chemin qui commence par `/`.
    expect(entree(/^Tableau/)).not.toHaveAttribute('aria-current');
  });

  it('garde quatre entrées : Tableau, Schémas, Séances, Plus', () => {
    monterSous('/schemas');
    const barre = within(
      screen.getByRole('navigation', { name: 'Navigation principale' })
    );
    // Le libellé seul : l'entrée courante porte en plus « Page actuelle ».
    expect(
      barre
        .getAllByRole('link')
        .map(
          lien =>
            lien.querySelector('[data-dwc="bottom-nav-label"]')?.textContent
        )
    ).toEqual(['Tableau', 'Schémas', 'Séances', 'Plus']);
  });

  it('range les notes sous « Plus » (ADR 0018)', () => {
    const entree = monterSous('/notes');

    expect(entree(/^Plus/)).toHaveAttribute('aria-current', 'page');
  });

  it('marque « Séances » sur une séance ouverte', () => {
    const entree = monterSous('/seances/une-seance');

    expect(entree(/^Séances/)).toHaveAttribute('aria-current', 'page');
  });
});

/**
 * LE RAIL DU BUREAU SUIT LE RANGEMENT DE « PLUS » (ADR 0047) : après les
 * trois entrées de chaque entraînement, le match, l'effectif et les notes,
 * puis l'application, au pied du rail.
 */
describe('sur grand écran, le rail', () => {
  beforeEach(() => {
    // Dès 64 rem : trois régions, et le rail à la place de la barre basse.
    window.matchMedia = (query: string) =>
      ({
        matches: query.includes('min-width: 64rem'),
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList;
  });

  const liens = () =>
    within(
      screen.getByRole('navigation', { name: 'Navigation principale' })
    ).getAllByRole('link');

  it('range ses dix entrées par usage, l’application en dernier', () => {
    monterSous('/schemas');
    expect(
      liens().map(
        lien => lien.querySelector('[data-dwc="bottom-nav-label"]')?.textContent
      )
    ).toEqual([
      'Tableau',
      'Schémas',
      'Séances',
      'Match',
      'Effectif',
      'Notes',
      'Lexique',
      'Réglages',
      'Compte',
      'À propos',
    ]);
  });

  it('le pied commence à l’application : le match n’y est plus', () => {
    monterSous('/schemas');
    const pied = liens().filter(lien =>
      lien.classList.contains('uwh-nav-foot')
    );
    expect(pied).toHaveLength(1);
    expect(pied[0]).toHaveAttribute('href', `${BASE}/lexique`);
  });

  it('marque « Match » comme page actuelle, sans passer par « Plus »', () => {
    const entree = monterSous('/match');
    expect(entree(/^Match/)).toHaveAttribute('aria-current', 'page');
  });
});
