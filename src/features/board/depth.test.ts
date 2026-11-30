import { describe, expect, it } from 'vitest';
import { apneaTable } from './apnea.ts';
import {
  bottomCount,
  divers,
  groupDepthAction,
  teamDivers,
  teamsInWater,
} from './depth.ts';
import { frameAt } from './frame.ts';
import {
  createTactic,
  playerId,
  PUCK_ID,
  refereeId,
  type Tactic,
} from './model.ts';
import { createBoardStore } from './store.ts';

/**
 * Ce que ces tests figent (ADR 0042) : LE COMPTE « AU FOND » EST CELUI DE LA
 * FRISE D'APNÉE à chaque étape, et suit le dessin pendant la lecture ; UN
 * GESTE DE GROUPE ne touche que les joueurs dans l'eau, d'un seul pas à
 * défaire, et un porteur qui remonte lâche le palet.
 */

const W = (n: number) => playerId('blanc', n);
const B = (n: number) => playerId('noir', n);

function tactic(): Tactic {
  return createTactic({ id: 't', name: '', now: '2026-11-30T00:00:00Z' });
}

/** Deux étapes : à la seconde, Blancs 1 et 2 et Noir 1 au fond. */
function twoSteps(): Tactic {
  const t = tactic();
  const second = structuredClone(t.steps[0]!);
  for (const id of [W(1), W(2), B(1)]) second.poses[id]!.surface = false;
  // Un remplaçant posé « au fond » ne compte pas : il est hors du jeu.
  second.poses[W(7)]!.surface = false;
  t.steps = [t.steps[0]!, second];
  return t;
}

const store = (t: Tactic = tactic()) => createBoardStore(t);

describe('le compte « Au fond »', () => {
  it('rend, à chaque étape, le compte de la frise d’apnée', () => {
    const t = twoSteps();
    const table = apneaTable(t);
    t.steps.forEach((_, i) => {
      expect(bottomCount(frameAt(t, i))).toEqual(table.bottom[i]);
    });
    expect(bottomCount(frameAt(t, 1))).toEqual({ blanc: 2, noir: 1 });
  });

  it('change pendant la lecture, quand le jeton change d’aspect', () => {
    const t = twoSteps();
    // Le canard se fait dans la première seconde de l'étape : au tout début
    // du passage, ils sont encore en surface ; à mi-passage, déjà au fond.
    // La frise, elle, garde le compte de l'étape de départ jusqu'au bout.
    expect(bottomCount(frameAt(t, 0.05))).toEqual({ blanc: 0, noir: 0 });
    expect(bottomCount(frameAt(t, 0.5))).toEqual({ blanc: 2, noir: 1 });
  });

  it('n’affiche que les équipes qui ont quelqu’un dans l’eau', () => {
    const s = store();
    expect(teamsInWater(s.getState().tactic)).toEqual(['blanc', 'noir']);
    s.getState().setCount('noir', 0);
    expect(teamsInWater(s.getState().tactic)).toEqual(['blanc']);
  });
});

describe('ce que propose le bouton de groupe', () => {
  it('« Plonger » dès qu’un joueur est en surface, « Remonter » s’ils sont tous au fond', () => {
    const t = twoSteps();
    expect(groupDepthAction(t, 1, [W(1), W(3)])).toBe('dive');
    expect(groupDepthAction(t, 1, [W(1), W(2)])).toBe('surface');
  });

  it('ignore les arbitres, les remplaçants et le palet ; rien à proposer sans joueur', () => {
    const t = twoSteps();
    const others = [refereeId(1), W(7), PUCK_ID];
    expect(divers(t, 1, [...others, W(1)])).toEqual([W(1)]);
    expect(groupDepthAction(t, 1, others)).toBeNull();
    // Ni le remplaçant au fond, ni l'arbitre ne font proposer « Remonter ».
    expect(groupDepthAction(t, 1, [W(1), W(7), refereeId(1)])).toBe('surface');
  });

  it('une équipe entière, ce sont ses joueurs dans l’eau, affichés', () => {
    const s = store();
    s.getState().setCount('blanc', 4);
    const t = s.getState().tactic;
    expect(teamDivers(t, 0, 'blanc')).toEqual([W(1), W(2), W(3), W(4)]);
  });
});

describe('plonger ou remonter à plusieurs', () => {
  it('fait plonger la sélection d’un geste, et « Annuler » la remonte d’un coup', () => {
    const s = store();
    s.getState().setSurfaces([W(1), W(2), W(3)], false);
    const poses = () => s.getState().tactic.steps[0]!.poses;
    expect([W(1), W(2), W(3)].map(id => poses()[id]!.surface)).toEqual([
      false,
      false,
      false,
    ]);
    expect(s.getState().past).toHaveLength(1);
    s.getState().undo();
    expect([W(1), W(2), W(3)].map(id => poses()[id]!.surface)).toEqual([
      true,
      true,
      true,
    ]);
  });

  it('laisse les remplaçants et les arbitres où ils sont', () => {
    const s = store();
    s.getState().setSurfaces([W(1), W(7), refereeId(2), PUCK_ID], false);
    const poses = s.getState().tactic.steps[0]!.poses;
    expect(poses[W(1)]!.surface).toBe(false);
    expect(poses[W(7)]!.surface).toBe(true);
    expect(poses[refereeId(2)]!.surface).toBeUndefined();
  });

  it('ne laisse aucun pas à défaire quand rien ne change', () => {
    const s = store();
    s.getState().setSurfaces([W(1), W(2)], true);
    s.getState().setSurfaces([W(7), refereeId(1)], false);
    expect(s.getState().past).toHaveLength(0);
  });

  it('un porteur qui remonte avec son groupe lâche le palet, qui reste au fond', () => {
    const s = store();
    s.getState().setCarrier(W(1));
    s.getState().setSurfaces([W(2)], false);
    const puck = s.getState().tactic.steps[0]!.puck;
    s.getState().setSurfaces([W(1), W(2)], true);
    const step = s.getState().tactic.steps[0]!;
    expect(step.carrier).toBeUndefined();
    expect(step.puck).toEqual(puck);
    expect(step.poses[W(1)]!.surface).toBe(true);
  });

  it('toute une équipe plonge, puis remonte ; l’autre ne bouge pas', () => {
    const s = store();
    const team = () => teamDivers(s.getState().tactic, 0, 'noir');
    s.getState().setSurfaces(team(), false);
    const count = () =>
      bottomCount(frameAt(s.getState().tactic, s.getState().playhead));
    expect(count()).toEqual({ blanc: 0, noir: 6 });
    expect(s.getState().tactic.steps[0]!.poses[B(7)]!.surface).toBe(true);
    s.getState().setSurfaces(team(), true);
    expect(count()).toEqual({ blanc: 0, noir: 0 });
    expect(s.getState().past).toHaveLength(2);
  });
});
