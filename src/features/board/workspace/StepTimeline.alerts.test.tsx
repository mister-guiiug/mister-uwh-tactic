import { beforeEach, describe, expect, it } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '@mister-guiiug/dev-pwa-config/react/toast';
import { I18nProvider } from '../../../i18n/index.ts';
import { apneaOnly, mixed, refereesOnly, speedOnly } from '../alertFixtures.ts';
import { apneaTable } from '../apnea.ts';
import { alertsByStep } from '../checks.ts';
import type { Tactic } from '../model.ts';
import { boardStore } from '../store.ts';
import { StepTimeline } from './StepTimeline.tsx';

/** La frise d'une phase chargée, comme `BoardScreen` la monte. */
function monter(tactic: Tactic, { simple = false, step = 0 } = {}) {
  act(() => {
    boardStore.getState().load(tactic);
    boardStore.getState().goTo(step);
  });
  return render(
    <I18nProvider>
      <ToastProvider>
        <StepTimeline
          alerted={alertsByStep(tactic, apneaTable(tactic))}
          simple={simple}
          onApnea={() => {}}
          canRecord
        />
      </ToastProvider>
    </I18nProvider>
  );
}

beforeEach(() => localStorage.setItem('dwc_locale', 'fr'));

/**
 * Ce que ces tests figent : LES ALERTES ONT LEUR ENTRÉE (ADR 0043).
 * « Apnée » ouvre la frise d'apnée et ne compte rien ; « Alertes (N) » dit
 * combien l'étape en porte et les range par famille ; chaque pastille nomme
 * sa famille ; en mode simple, la pastille de l'étape courante dit l'alerte
 * en une phrase.
 */
describe('les alertes sur la frise', () => {
  it('« Apnée » ne porte plus de pastille ; « Alertes » compte celles de l’étape', async () => {
    monter(speedOnly(), { step: 1 });
    const apnee = screen.getByRole('button', { name: 'Apnée' });
    expect(apnee.textContent).toBe('Apnée');
    const alertes = screen.getByRole('button', { name: 'Alertes (2)' });
    // Le chiffre est dessiné par CSS (WCAG 2.5.3) : on lit sa source.
    expect(
      alertes.querySelector('.uwh-timeline__count')?.getAttribute('data-count')
    ).toBe('2');

    await userEvent.click(alertes);
    const liste = screen.getByRole('dialog', { name: 'Alertes de l’étape 2' });
    expect(
      within(liste)
        .getByRole('list', { name: 'Vitesse' })
        .querySelectorAll('li')
    ).toHaveLength(2);
    expect(within(liste).queryByRole('list', { name: 'Apnée' })).toBeNull();
  });

  it('l’indicateur n’existe que sur une étape alertée', () => {
    monter(speedOnly(), { step: 0 });
    expect(screen.queryByRole('button', { name: /^Alertes/ })).toBeNull();
  });

  it('des familles mêlées se rangent chacune sous son nom', async () => {
    monter(mixed(), { step: 1 });
    await userEvent.click(screen.getByRole('button', { name: 'Alertes (2)' }));
    const liste = screen.getByRole('dialog', { name: 'Alertes de l’étape 2' });
    expect(within(liste).getByRole('list', { name: 'Apnée' })).toBeTruthy();
    expect(within(liste).getByRole('list', { name: 'Vitesse' })).toBeTruthy();
  });

  it('chaque pastille nomme la famille de son alerte, ou leur nombre', () => {
    const { unmount } = monter(apneaOnly());
    expect(
      screen.getByRole('button', { name: 'Étape 2, apnée au-delà du seuil' })
    ).toBeTruthy();
    unmount();

    const vitesse = monter(speedOnly());
    expect(
      screen.getByRole('button', {
        name: 'Étape 2, vitesse au-delà du maximum',
      })
    ).toBeTruthy();
    vitesse.unmount();

    const arbitres = monter(refereesOnly());
    expect(
      screen.getByRole('button', {
        name: 'Étape 1, palet hors de vue des arbitres',
      })
    ).toBeTruthy();
    arbitres.unmount();

    monter(mixed());
    const puce = screen.getByRole('button', { name: 'Étape 2, 2 alertes' });
    // Au survol, les familles mêlées se nomment.
    expect(puce.getAttribute('title')).toBe(
      'Étape 2, 2 alertes : Apnée · Vitesse'
    );
    expect(screen.getByRole('button', { name: 'Étape 1' })).toBeTruthy();
  });

  it('en mode simple, toucher la pastille alertée de l’étape courante dit l’alerte', async () => {
    monter(speedOnly(), { simple: true });
    expect(screen.queryByRole('button', { name: /^Alertes/ })).toBeNull();
    const puce = screen.getByRole('button', {
      name: 'Étape 2, vitesse au-delà du maximum',
    });
    // Le premier toucher mène à l'étape, sans rien dire.
    await userEvent.click(puce);
    expect(boardStore.getState().step).toBe(1);
    expect(screen.queryByText(/nage trop vite/)).toBeNull();

    await userEvent.click(puce);
    expect(
      await screen.findByText(
        'Blanc 2 nage trop vite : 3,3 m/s, pour 2,5 au plus. Et 1 autre alerte.'
      )
    ).toBeTruthy();
  });
});
