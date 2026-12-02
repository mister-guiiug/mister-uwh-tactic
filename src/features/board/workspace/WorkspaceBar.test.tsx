import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { I18nProvider } from '../../../i18n/index.ts';
import css from '../../../index.css?raw';
import { createTactic } from '../model.ts';
import { boardStore } from '../store.ts';
import { WorkspaceBar } from './WorkspaceBar.tsx';

function monter() {
  const gestes = {
    onSave: vi.fn(),
    onPresent: vi.fn(),
    onShare: vi.fn(),
    onMenu: vi.fn(),
  };
  render(
    <I18nProvider>
      <MemoryRouter>
        <WorkspaceBar saveState="draft" {...gestes} />
      </MemoryRouter>
    </I18nProvider>
  );
  return gestes;
}

const bouton = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  localStorage.setItem('dwc_locale', 'fr');
  act(() => boardStore.getState().load(createTactic({ id: 't', name: '' })));
});

/**
 * Ce que ces tests figent : LA BARRE PORTE UN BOUTON PAR MOMENT (ADR 0045) —
 * « Présenter », « Partager », « Enregistrer » —, chacun nommé par le mot
 * qu'il affiche, et le téléphone n'y garde que quatre places.
 */
describe('la barre du schéma', () => {
  it('« Présenter » lance la présentation, d’un geste', async () => {
    const user = userEvent.setup();
    const gestes = monter();
    await user.click(bouton('Présenter'));
    expect(gestes.onPresent).toHaveBeenCalledTimes(1);
    // Il agit tout de suite : il n'annonce aucune boîte.
    expect(bouton('Présenter')).not.toHaveAttribute('aria-haspopup');
    expect(bouton('Présenter')).toHaveAccessibleDescription(
      'Plein écran, écran maintenu allumé.'
    );
  });

  it('« Partager » et « ⋯ » ouvrent chacun leur feuille', async () => {
    const user = userEvent.setup();
    const gestes = monter();
    await user.click(bouton('Partager'));
    expect(gestes.onShare).toHaveBeenCalledTimes(1);
    await user.click(bouton('Plus d’actions'));
    expect(gestes.onMenu).toHaveBeenCalledTimes(1);
    for (const name of ['Partager', 'Plus d’actions']) {
      expect(bouton(name)).toHaveAttribute('aria-haspopup', 'dialog');
    }
  });

  it('le mot affiché est le nom du bouton (WCAG 2.5.3)', () => {
    monter();
    for (const name of ['Présenter', 'Partager', 'Enregistrer']) {
      expect(bouton(name).textContent).toBe(name);
    }
  });

  it('annuler et rétablir suivent l’historique du tableau', async () => {
    const user = userEvent.setup();
    monter();
    expect(bouton('Annuler')).toBeDisabled();
    expect(bouton('Rétablir')).toBeDisabled();
    act(() => boardStore.getState().addStep());
    await user.click(bouton('Annuler'));
    expect(boardStore.getState().tactic.steps).toHaveLength(1);
    await user.click(bouton('Rétablir'));
    expect(boardStore.getState().tactic.steps).toHaveLength(2);
  });

  /*
   * LA FEUILLE DE STYLE EST LUE, pas rendue : jsdom ne met rien en page. Ce
   * qu'on fige, c'est la règle — sous 768 px, « Rétablir » et « Partager »
   * quittent la barre, et « Présenter » se réduit à son icône sans perdre sa
   * cible de 44 px.
   */
  it('au téléphone, quatre places : « Rétablir » et « Partager » partent', () => {
    const telephone = css.slice(
      css.indexOf('« PRÉSENTER » ET « PARTAGER » (ADR 0045)')
    );
    const regle = telephone.slice(
      telephone.indexOf('@media (max-width: 47.99rem)'),
      telephone.indexOf('@media (min-width: 48rem)')
    );
    expect(regle).toMatch(/\.uwh-bar__redo\s*\{\s*display: none;/);
    expect(regle).toMatch(
      /\.uwh-bar__present\s*\{[^}]*min-width: var\(--size-element-lg\)/
    );
    expect(regle).toMatch(
      /\.uwh-bar__present \.uwh-bar__action-text\s*\{\s*display: none;/
    );
    // « Partager » ne paraît qu'à partir de 768 px.
    expect(css).toMatch(
      /\.uwh-bar__crumb,\s*\.uwh-bar__share\s*\{\s*display: none;/
    );
  });
});
