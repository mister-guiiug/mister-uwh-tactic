import { describe, expect, it } from 'vitest';
import { PASS, receiverAt, stickTip } from './carry.ts';
import { frameAt } from './frame.ts';
import { createBoardStore, MAX_STEPS } from './store.ts';
import { createTactic, distance, playerId, type Step } from './model.ts';

const W1 = playerId('blanc', 1);
const W2 = playerId('blanc', 2);
const W3 = playerId('blanc', 3);
const W7 = playerId('blanc', 7);

/**
 * Blanc 1 au fond, le palet au bout de sa crosse ; Blanc 3 en surface,
 * six mètres devant lui. Les autres sont contre leur mur.
 */
function store() {
  const s = createBoardStore(
    createTactic({ id: 't', name: '', now: '2026-11-30T00:00:00Z' })
  );
  s.getState().move(W1, { x: 10, y: 7.5 });
  s.getState().setCarrier(W1);
  s.getState().move(W3, { x: 16, y: 7.5 });
  return s;
}

type Store = ReturnType<typeof store>;
const at = (s: Store, index: number): Step => s.getState().tactic.steps[index]!;
const tipOf = (step: Step, id: string) => stickTip(step.poses[id]!, false);

/**
 * Ce que ces tests figent : UNE PASSE PART DU FOND ET Y ARRIVE (ADR 0041).
 * Elle part du palet, au bout de la crosse du porteur ; son receveur porte
 * le palet à l'étape suivante, au fond — en un seul geste à défaire, sur
 * la ligne affichée.
 */
describe('« Passe à… » : le palet change de mains', () => {
  it('le receveur porte le palet à l’étape suivante, créée, et y plonge', () => {
    const s = store();
    const before = at(s, 0);
    const pass = s.getState().passTo(W1, W3);
    expect(pass).toEqual({
      passer: W1,
      receiver: W3,
      step: 1,
      dived: true,
      created: true,
    });
    expect(s.getState().tactic.steps).toHaveLength(2);
    // On reste sur l'étape de la passe : la flèche qu'on vient de tracer.
    expect(s.getState().step).toBe(0);

    const next = at(s, 1);
    expect(next.carrier).toBe(W3);
    expect(next.poses[W3]!.surface).toBe(false);
    expect(distance(next.puck, tipOf(next, W3))).toBeLessThan(1e-6);
    // L'étape de la passe garde son porteur, et son receveur en surface.
    const now = at(s, 0);
    expect(now.carrier).toBe(W1);
    expect(now.poses[W3]!.surface).toBe(true);
    expect(now.puck).toEqual(before.puck);
    // La flèche part du palet et finit là où il arrive.
    expect(now.arrows).toEqual([
      { kind: 'pass', from: before.puck, to: next.puck },
    ]);
  });

  it('les étapes d’après, copiées avant la passe, gardent le nouveau porteur', () => {
    const s = store();
    // Trois copies faites AVANT la passe : toutes donnent le palet à Blanc 1.
    s.getState().addStep();
    s.getState().addStep();
    s.getState().addStep();
    s.getState().goTo(0);
    // La dernière a un autre porteur : la suite s'arrête là.
    s.getState().goTo(3);
    s.getState().setCarrier(W2);
    s.getState().goTo(0);
    s.getState().passTo(W1, W3);
    expect([1, 2, 3].map(i => at(s, i).carrier)).toEqual([W3, W3, W2]);
    // Le palet suit sa crosse, au fond, à chaque étape qu'il porte.
    for (const i of [1, 2]) {
      expect(at(s, i).poses[W3]!.surface).toBe(false);
      expect(distance(at(s, i).puck, tipOf(at(s, i), W3))).toBeLessThan(1e-6);
    }
  });

  it('un seul geste à défaire, et à rétablir', () => {
    const s = store();
    const past = s.getState().past.length;
    s.getState().passTo(W1, W3);
    expect(s.getState().past).toHaveLength(past + 1);
    s.getState().undo();
    expect(s.getState().tactic.steps).toHaveLength(1);
    expect(at(s, 0).arrows).toHaveLength(0);
    s.getState().redo();
    expect(at(s, 1).carrier).toBe(W3);
  });

  it('l’étape suivante existante reçoit le porteur, sans étape de plus', () => {
    const s = store();
    s.getState().addStep();
    s.getState().setSurface(W3, false);
    s.getState().goTo(0);
    const pass = s.getState().passTo(W1, W3);
    expect(pass).toMatchObject({ step: 1, dived: false, created: false });
    expect(s.getState().tactic.steps).toHaveLength(2);
    expect(at(s, 1).carrier).toBe(W3);
    expect(distance(at(s, 1).puck, tipOf(at(s, 1), W3))).toBeLessThan(1e-6);
  });

  it('refusée sans le palet, à soi-même, à un remplaçant : rien ne change', () => {
    const s = store();
    const doc = s.getState().doc;
    expect(s.getState().passTo(W3, W1)).toBeNull();
    expect(s.getState().passTo(W1, W1)).toBeNull();
    expect(s.getState().passTo(W1, W7)).toBeNull();
    expect(s.getState().doc).toBe(doc);
    // Sans porteur, personne ne passe.
    s.getState().setCarrier(null);
    expect(s.getState().passTo(W1, W3)).toBeNull();
  });

  it('une phase de trente étapes : pas d’étape où arriver, rien ne change', () => {
    const s = store();
    for (let i = 1; i < MAX_STEPS; i++) s.getState().addStep();
    const doc = s.getState().doc;
    expect(s.getState().passTo(W1, W3)).toBeNull();
    expect(s.getState().doc).toBe(doc);
  });
});

describe('les outils « Passe » et « Flick » : l’accroche au palet', () => {
  it('le receveur est le joueur le plus proche de l’arrivée, dans sa zone de toucher', () => {
    const s = store();
    const step = at(s, 0);
    const tactic = s.getState().tactic;
    expect(receiverAt(tactic, step, { x: 16.5, y: 7.5 })).toBe(W3);
    expect(
      receiverAt(tactic, step, { x: 16 + PASS.reach + 0.1, y: 7.5 })
    ).toBeNull();
    // Un remplaçant, dans sa zone le long du bord, ne reçoit pas.
    expect(receiverAt(tactic, step, step.poses[W7]!)).toBeNull();
  });

  it('une passe partie près du palet, arrivée sur un joueur, transmet', () => {
    const s = store();
    const puck = at(s, 0).puck;
    const pass = s.getState().addArrow({
      kind: 'pass',
      from: { x: puck.x - 1, y: puck.y + 0.5 },
      to: { x: 16.4, y: 7.9 },
    });
    expect(pass).toMatchObject({ passer: W1, receiver: W3, created: true });
    expect(at(s, 0).arrows[0]).toEqual({
      kind: 'pass',
      from: puck,
      to: at(s, 1).puck,
    });
    expect(at(s, 1).carrier).toBe(W3);
  });

  it('le flick part du porteur et retombe au bout de la crosse du receveur', () => {
    const s = store();
    const puck = at(s, 0).puck;
    s.getState().addArrow({ kind: 'flick', from: puck, to: { x: 16, y: 7.5 } });
    const tactic = s.getState().tactic;
    expect(at(s, 1).carrier).toBe(W3);
    // La parabole du flick joue : le palet décolle à mi-chemin, et retombe.
    expect(frameAt(tactic, 0.5).puckHeight).toBeGreaterThan(0);
    expect(frameAt(tactic, 1).puckHeight).toBe(0);
    expect(frameAt(tactic, 1).puck).toEqual(at(s, 1).puck);
  });

  it('arrivée hors de tout joueur : accrochée au palet, sans transfert', () => {
    const s = store();
    const puck = at(s, 0).puck;
    const pass = s.getState().addArrow({
      kind: 'pass',
      from: { x: puck.x + 0.5, y: puck.y },
      to: { x: 13, y: 3 },
    });
    expect(pass).toBeNull();
    expect(s.getState().tactic.steps).toHaveLength(1);
    expect(at(s, 0).arrows[0]!.from).toEqual(puck);
  });

  it('sans porteur, la passe s’accroche au palet sans rien transmettre', () => {
    const s = store();
    s.getState().setCarrier(null);
    const puck = at(s, 0).puck;
    const pass = s.getState().addArrow({
      kind: 'pass',
      from: puck,
      to: { x: 16, y: 7.5 },
    });
    expect(pass).toBeNull();
    expect(s.getState().tactic.steps).toHaveLength(1);
    expect(at(s, 0).carrier).toBeUndefined();
  });

  it('loin du palet, la flèche reste un dessin libre, comme avant', () => {
    const s = store();
    const pass = s.getState().addArrow({
      kind: 'pass',
      from: { x: 4, y: 3 },
      to: { x: 16, y: 7.5 },
    });
    expect(pass).toBeNull();
    expect(at(s, 0).arrows[0]).toEqual({
      kind: 'pass',
      from: { x: 4, y: 3 },
      to: { x: 16, y: 7.5 },
    });
    expect(s.getState().tactic.steps).toHaveLength(1);
  });

  it('un déplacement ne transmet jamais', () => {
    const s = store();
    const puck = at(s, 0).puck;
    expect(
      s.getState().addArrow({ kind: 'move', from: puck, to: { x: 16, y: 7.5 } })
    ).toBeNull();
    expect(s.getState().tactic.steps).toHaveLength(1);
  });

  it('une phase pleine : la passe reste un dessin, accroché au palet', () => {
    const s = store();
    for (let i = 1; i < MAX_STEPS; i++) s.getState().addStep();
    const puck = at(s, MAX_STEPS - 1).puck;
    const pass = s.getState().addArrow({
      kind: 'pass',
      from: puck,
      to: { x: 16, y: 7.5 },
    });
    expect(pass).toBeNull();
    expect(at(s, MAX_STEPS - 1).arrows[0]!.from).toEqual(puck);
  });
});

describe('la passe et les variantes (ADR 0027)', () => {
  /** Deux étapes sur la principale, une variante qui part de la première. */
  function forked() {
    const s = store();
    s.getState().addStep();
    s.getState().goTo(0);
    s.getState().createVariant();
    return s;
  }

  it('à l’embranchement, vue depuis la variante : sa première étape reçoit', () => {
    const s = forked();
    const variant = s.getState().line!;
    s.getState().goTo(0);
    const pass = s.getState().passTo(W1, W3);
    expect(pass).toMatchObject({ step: 1, created: false });
    const { doc } = s.getState();
    expect(doc.variants![0]!.steps[0]!.carrier).toBe(W3);
    // La principale garde son porteur à l'étape d'après.
    expect(doc.steps[1]!.carrier).toBe(W1);
    // La flèche est sur une étape commune : les deux lignes la voient.
    expect(doc.steps[0]!.arrows).toHaveLength(1);
    expect(s.getState().line).toBe(variant);
  });

  it('au bout d’une variante, l’étape créée est à elle', () => {
    const s = forked();
    s.getState().goTo(1);
    const pass = s.getState().passTo(W1, W3);
    expect(pass).toMatchObject({ step: 2, created: true });
    const { doc } = s.getState();
    expect(doc.variants![0]!.steps).toHaveLength(2);
    expect(doc.variants![0]!.steps[1]!.carrier).toBe(W3);
    expect(doc.steps).toHaveLength(2);
    expect(doc.steps[1]!.carrier).toBe(W1);
  });

  it('au bout de la principale, la variante garde son embranchement', () => {
    const s = forked();
    s.getState().setLine(null);
    s.getState().goTo(1);
    s.getState().passTo(W1, W3);
    const { doc } = s.getState();
    expect(doc.steps).toHaveLength(3);
    expect(doc.steps[2]!.carrier).toBe(W3);
    expect(doc.variants![0]!.from).toBe(0);
    expect(doc.variants![0]!.steps).toHaveLength(1);
    expect(doc.variants![0]!.steps[0]!.carrier).toBe(W1);
  });

  it('annuler rend le document et la ligne de la passe', () => {
    const s = forked();
    const variant = s.getState().line;
    s.getState().goTo(1);
    s.getState().passTo(W1, W3);
    s.getState().setLine(null);
    s.getState().undo();
    expect(s.getState().line).toBe(variant);
    expect(s.getState().doc.variants![0]!.steps).toHaveLength(1);
  });
});
