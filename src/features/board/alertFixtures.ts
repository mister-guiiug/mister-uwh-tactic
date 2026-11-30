import { createTactic, playerId, refereeId, type Tactic } from './model.ts';

/**
 * DES PHASES QUI PORTENT UNE ALERTE CONNUE, pour les tests de la frise et
 * des phrases (ADR 0043) : une famille à la fois, ou deux mêlées.
 */

export const W1 = playerId('blanc', 1);
export const W2 = playerId('blanc', 2);

/** Deux étapes de la position de départ, de 6 s chacune, seuil à 10 s. */
function twoSteps(): Tactic {
  const t = createTactic({ id: 't', name: '', now: '2026-11-30T00:00:00Z' });
  t.display.apneaLimit = 10;
  t.steps = [structuredClone(t.steps[0]!), structuredClone(t.steps[0]!)];
  t.steps[0]!.duration = 6;
  t.steps[1]!.duration = 6;
  return t;
}

/**
 * Deux nageurs trop rapides pour rejoindre l'étape 2 : Blanc 1 nage 18 m en
 * 6 s (3 m/s), Blanc 2 en nage 20 (3,3 m/s).
 */
export function speedOnly(): Tactic {
  const t = twoSteps();
  t.steps[0]!.poses[W1] = { x: 2, y: 5, angle: 0, surface: true };
  t.steps[1]!.poses[W1] = { x: 20, y: 5, angle: 0, surface: true };
  t.steps[0]!.poses[W2] = { x: 2, y: 9, angle: 0, surface: true };
  t.steps[1]!.poses[W2] = { x: 22, y: 9, angle: 0, surface: true };
  return t;
}

/** Blanc 1 reste au fond : 12 s pour 10 à l'étape 2. */
export function apneaOnly(): Tactic {
  const t = twoSteps();
  for (const step of t.steps) step.poses[W1]!.surface = false;
  return t;
}

/** Champ de vision affiché, les arbitres tournés vers les murs. */
export function refereesOnly(): Tactic {
  const t = twoSteps();
  t.display.fieldOfView = true;
  for (const step of t.steps) {
    step.puck = { x: 12.5, y: 7.5 };
    step.poses[refereeId(1)] = { x: 2, y: 2, angle: 180 };
    step.poses[refereeId(2)] = { x: 23, y: 13, angle: 0 };
    step.poses[refereeId(3)] = { x: 23, y: 2, angle: 0 };
  }
  return t;
}

/** L'apnée de Blanc 1 et la vitesse de Blanc 2 (3,3 m/s), à l'étape 2. */
export function mixed(): Tactic {
  const t = apneaOnly();
  t.steps[0]!.poses[W2] = { x: 2, y: 9, angle: 0, surface: true };
  t.steps[1]!.poses[W2] = { x: 22, y: 9, angle: 0, surface: true };
  return t;
}
