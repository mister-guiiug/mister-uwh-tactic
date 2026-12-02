import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { I18nProvider } from '../../i18n/index.ts';
import { PlusScreen } from './PlusScreen.tsx';

// Le backend retenu, que chaque test pose : `null` en local, `supabase`
// quand la synchronisation est là.
const coverage = vi.hoisted(() => ({ kind: null as string | null }));
vi.mock('../../backend/index.ts', () => ({ coverage }));

function monter() {
  render(
    <I18nProvider>
      <MemoryRouter>
        <PlusScreen />
      </MemoryRouter>
    </I18nProvider>
  );
}

/** Le titre de chaque entrée d'une liste, dans l'ordre. */
const titres = (liste: HTMLElement) =>
  within(liste)
    .getAllByRole('link')
    .map(lien => lien.querySelector('.uwh-entry__title')?.textContent);

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('dwc_locale', 'fr');
  coverage.kind = null;
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

/**
 * Ce que ces tests figent : « PLUS » EST RANGÉ PAR USAGE, EN TROIS GROUPES
 * TITRÉS (ADR 0047), et « Compte » dit vrai que le backend soit là ou non.
 */
describe('« Plus »', () => {
  it('trois groupes, chacun un vrai titre et la liste qu’il nomme', () => {
    monter();
    expect(
      screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent)
    ).toEqual(['Au bord du bassin', 'Mon club', 'Application']);

    expect(
      titres(screen.getByRole('list', { name: 'Au bord du bassin' }))
    ).toEqual(['Match']);
    expect(titres(screen.getByRole('list', { name: 'Mon club' }))).toEqual([
      'Mon effectif',
      'Notes du coach',
    ]);
    expect(titres(screen.getByRole('list', { name: 'Application' }))).toEqual([
      'Réglages',
      'Compte',
      'Lexique',
      'À propos',
    ]);
  });

  it('chaque entrée mène à son écran, et se nomme par ce qu’elle affiche', () => {
    monter();
    const match = screen.getByRole('link', { name: /^Match/ });
    expect(match).toHaveAttribute('href', '/match');
    // Le titre, puis l'aide : le nom accessible est le texte visible.
    expect(match).not.toHaveAttribute('aria-label');
    expect(match).toHaveTextContent(
      'MatchLe chrono d’un match : mi-temps, score, temps morts, exclusions.'
    );
  });

  it('sans backend, « Compte » dit que les comptes ne sont pas activés', () => {
    monter();
    expect(screen.getByRole('link', { name: /^Compte/ })).toHaveTextContent(
      'Les comptes ne sont pas activés sur cette installation.'
    );
  });

  it('avec un backend, « Compte » dit ce qu’apporte un compte', () => {
    coverage.kind = 'supabase';
    monter();
    const compte = screen.getByRole('link', { name: /^Compte/ });
    expect(compte).toHaveAttribute('href', '/compte');
    expect(compte).toHaveTextContent(
      'Retrouvez vos schémas, vos séances et vos notes sur chaque appareil.'
    );
    expect(compte).not.toHaveTextContent('pas activés');
  });
});
