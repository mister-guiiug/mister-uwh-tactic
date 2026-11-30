import { beforeEach, describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { I18nProvider, useI18n } from '../../i18n/index.ts';
import {
  W1,
  W2,
  apneaOnly,
  mixed,
  refereesOnly,
  speedOnly,
} from './alertFixtures.ts';
import { alertGroups, alertSentence, chipAlertLabel } from './alertText.ts';
import { apneaTable } from './apnea.ts';
import { stepAlerts } from './checks.ts';
import type { Tactic } from './model.ts';

beforeEach(() => localStorage.setItem('dwc_locale', 'fr'));

/** Ce qu'il faut pour dire les alertes de l'étape `step` de `tactic`. */
function context(tactic: Tactic, step: number) {
  const { result } = renderHook(() => useI18n(), { wrapper: I18nProvider });
  const { t, fmt, m } = result.current;
  const apnea = apneaTable(tactic);
  return {
    t,
    fmt,
    m,
    tactic,
    apnea,
    step,
    alerts: stepAlerts(tactic, apnea, step),
  };
}

/**
 * Ce que ces tests figent : UNE ALERTE SE DIT PAR SA FAMILLE (ADR 0043).
 * La pastille nomme l'apnée, la vitesse ou les arbitres, et leur nombre
 * quand elles sont mêlées ; le mode simple la dit en une phrase.
 */
describe('les mots des alertes', () => {
  it('une pastille nomme la famille de son alerte', () => {
    const name = (tactic: Tactic, step: number) => {
      const ctx = context(tactic, step);
      return chipAlertLabel(ctx, step, ctx.alerts).label;
    };
    expect(name(apneaOnly(), 1)).toBe('Étape 2, apnée au-delà du seuil');
    expect(name(speedOnly(), 1)).toBe('Étape 2, vitesse au-delà du maximum');
    expect(name(refereesOnly(), 0)).toBe(
      'Étape 1, palet hors de vue des arbitres'
    );
    expect(name(mixed(), 1)).toBe('Étape 2, 2 alertes');
  });

  it('les familles mêlées se nomment dans l’ordre : apnée, vitesse, arbitres', () => {
    const ctx = context(mixed(), 1);
    expect(chipAlertLabel(ctx, 1, ctx.alerts).families).toEqual([
      'apnea',
      'speed',
    ]);
    expect(alertGroups(ctx)).toEqual([
      {
        family: 'apnea',
        lines: ['Blanc 1 dépasse son apnée : 12 s pour 10 s.'],
      },
      {
        family: 'speed',
        lines: [
          'Blanc 2 : 3,3 m/s pour rejoindre cette étape, au-delà de 2,5 m/s.',
        ],
      },
    ]);
  });

  it('le mode simple dit l’alerte la plus parlante, et combien il en reste', () => {
    expect(alertSentence(context(speedOnly(), 1))).toBe(
      'Blanc 2 nage trop vite : 3,3 m/s, pour 2,5 au plus. Et 1 autre alerte.'
    );
    expect(alertSentence(context(apneaOnly(), 1))).toBe(
      'Blanc 1 reste trop longtemps au fond : 12 s, pour 10 au plus.'
    );
    expect(alertSentence(context(refereesOnly(), 0))).toBe(
      'Aucun arbitre ne voit le palet.'
    );
    expect(alertSentence(context(mixed(), 1))).toBe(
      'Blanc 1 reste trop longtemps au fond : 12 s, pour 10 au plus. Et 1 autre alerte.'
    );
    expect(alertSentence(context(speedOnly(), 0))).toBeNull();
  });

  it('un prénom seul quand personne d’autre ne le porte', () => {
    const tactic = speedOnly();
    const players = tactic.roster.players;
    players.find(p => p.id === W2)!.name = 'AC';
    expect(alertSentence(context(tactic, 1))).toMatch(/^AC nage trop vite/);
    players.find(p => p.id === W1)!.name = 'AC';
    expect(alertSentence(context(tactic, 1))).toMatch(
      /^Blanc 2 \(AC\) nage trop vite/
    );
  });
});
