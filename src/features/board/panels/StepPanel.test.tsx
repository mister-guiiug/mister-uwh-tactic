import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '@mister-guiiug/dev-pwa-config/react/toast';
import { I18nProvider } from '../../../i18n/index.ts';
import { speedOnly } from '../alertFixtures.ts';
import type { Tactic } from '../model.ts';
import { boardStore } from '../store.ts';
import { StepPanel } from './StepPanel.tsx';

/** L'onglet « Étape » d'une phase chargée, à l'étape voulue. */
function monter(tactic: Tactic, step = 0) {
  act(() => {
    boardStore.getState().load(tactic);
    boardStore.getState().goTo(step);
  });
  return render(
    <I18nProvider>
      <ToastProvider>
        <MemoryRouter>
          <StepPanel formatDistance={m => `${m.toFixed(1)} m`} />
        </MemoryRouter>
      </ToastProvider>
    </I18nProvider>
  );
}

/** Deux étapes ; la seconde porte deux alertes de vitesse et une passe. */
function phase(): Tactic {
  const tactic = speedOnly();
  tactic.steps[1]!.arrows = [
    { kind: 'pass', from: { x: 5, y: 5 }, to: { x: 10, y: 5 } },
  ];
  return tactic;
}

/** Chaque élément vient après le précédent, dans l'ordre de la page. */
function expectInOrder(elements: Element[]) {
  elements.slice(1).forEach((element, i) => {
    expect(
      elements[i]!.compareDocumentPosition(element) &
        Node.DOCUMENT_POSITION_FOLLOWING,
      `${element.textContent} après ${elements[i]!.textContent}`
    ).toBeTruthy();
  });
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('dwc_locale', 'fr');
});

afterEach(cleanup);

/**
 * Ce que ces tests figent (ADR 0046) : L'ONGLET « ÉTAPE » S'ORDONNE AUTOUR DE
 * LA CONSIGNE — elle d'abord, puis la durée et l'arrêt de jeu, puis les
 * gestes sur l'étape, puis ses alertes et ses flèches — et la carte
 * « Premiers pas » n'y est plus.
 */
describe('l’onglet « Étape », autour de la consigne', () => {
  it('la consigne en tête ; « Écrire à partir du tableau » juste dessous', () => {
    monter(phase(), 1);
    const champs = [
      ...document.querySelectorAll('textarea, input, select, button'),
    ];
    const consigne = screen.getByLabelText('Consigne de l’étape 2');
    expect(champs[0]).toBe(consigne);
    expect(champs[1]).toBe(
      screen.getByRole('button', { name: 'Écrire à partir du tableau' })
    );
  });

  it('puis la durée et l’arrêt de jeu, les gestes, les alertes, les flèches', () => {
    monter(phase(), 1);
    expectInOrder([
      screen.getByLabelText('Consigne de l’étape 2'),
      screen.getByLabelText('Durée de l’étape 2 (s)'),
      screen.getByLabelText('Arrêt de jeu'),
      screen.getByRole('heading', { name: 'Étape 2 / 2 · 2 étapes' }),
      screen.getByRole('button', { name: 'Ajouter une étape' }),
      screen.getByRole('button', { name: 'Supprimer l’étape' }),
      screen.getByRole('button', { name: 'Placer l’étape plus tôt' }),
      screen.getByRole('button', { name: 'Placer l’étape plus tard' }),
      screen.getByRole('heading', { name: 'Alertes de l’étape 2' }),
      screen.getByRole('heading', { name: 'Flèches de l’étape 2' }),
      screen.getByRole('button', { name: 'Supprimer la flèche 1' }),
      screen.getByRole('button', { name: /^Retourner la phase/ }),
      screen.getByRole('button', { name: 'Replacer à l’engagement' }),
    ]);
  });

  it('les gestes sur l’étape forment un groupe, nommé par son rang', () => {
    monter(phase(), 1);
    const gestes = screen.getByRole('region', {
      name: 'Étape 2 / 2 · 2 étapes',
    });
    expect(gestes).toContainElement(
      screen.getByRole('button', { name: 'Ajouter une étape' })
    );
    expect(gestes).toContainElement(
      screen.getByRole('button', { name: 'Placer l’étape plus tard' })
    );
  });

  it('une consigne écrite retire « Écrire à partir du tableau »', async () => {
    const user = userEvent.setup();
    monter(phase(), 1);
    await user.click(
      screen.getByRole('button', { name: 'Écrire à partir du tableau' })
    );
    expect(screen.getByLabelText('Consigne de l’étape 2')).not.toHaveValue('');
    expect(
      screen.queryByRole('button', { name: 'Écrire à partir du tableau' })
    ).toBeNull();
  });

  it('la carte « Premiers pas » a quitté le panneau, et sa clé avec elle', () => {
    monter(phase());
    expect(screen.queryByText('Premiers pas')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Compris' })).toBeNull();
    expect(localStorage.getItem('mister-uwh-tactic:premiers-pas')).toBeNull();
  });
});
