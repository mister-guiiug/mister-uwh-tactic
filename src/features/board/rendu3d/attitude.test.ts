import { describe, expect, it } from 'vitest';
import {
  approachFactor,
  BEHIND,
  bodyPitch,
  kickAmplitude,
  kickRate,
  limitPitch,
  lookAngles,
  MAX_PITCH,
  Motion,
  NECK,
  REACH,
  RESPONSE,
} from './attitude.ts';

/** Fait nager `motion` à vitesse constante pendant `seconds`, à 60 images/s. */
function swim(
  motion: Motion,
  seconds: number,
  velocity: { x: number; y: number; z: number },
  from = { x: 0, y: 0, z: 0 }
) {
  const dt = 1 / 60;
  const at = { ...from };
  for (let t = 0; t < seconds; t += dt) {
    at.x += velocity.x * dt;
    at.y += velocity.y * dt;
    at.z += velocity.z * dt;
    motion.step(dt, at);
  }
  return at;
}

describe('l’allure d’un nageur', () => {
  it('se déduit des positions successives, lissée', () => {
    const motion = new Motion();
    swim(motion, 0.1, { x: 1.5, y: 0, z: 0 });
    // Un dixième de seconde : l'allure n'est pas encore atteinte.
    expect(motion.speed).toBeGreaterThan(0.2);
    expect(motion.speed).toBeLessThan(1);
    swim(motion, 3, { x: 0.9, y: 0, z: 1.2 });
    expect(motion.speed).toBeCloseTo(1.5, 2);
    expect(motion.climb).toBeCloseTo(0, 5);
  });

  it('compte la montée à part, positive vers la surface', () => {
    const motion = new Motion();
    swim(motion, 3, { x: 0.5, y: -0.8, z: 0 });
    expect(motion.climb).toBeCloseTo(-0.8, 2);
    expect(motion.speed).toBeCloseTo(0.5, 2);
  });

  it('ne prend pas un saut d’étape pour une nage', () => {
    const motion = new Motion();
    const at = swim(motion, 3, { x: 1, y: 0, z: 0 });
    // Dix mètres en une image : l'étape a changé d'un coup.
    motion.step(1 / 60, { x: at.x + 10, y: at.y, z: at.z });
    expect(motion.speed).toBe(0);
    // La nage reprend depuis la nouvelle place, sans se souvenir du saut.
    swim(motion, 3, { x: 1, y: 0, z: 0 }, { x: at.x + 10, y: at.y, z: at.z });
    expect(motion.speed).toBeCloseTo(1, 2);
  });

  it('retombe à l’arrêt quand le nageur ne bouge plus', () => {
    const motion = new Motion();
    const at = swim(motion, 3, { x: 1.2, y: 0, z: 0 });
    swim(motion, 3, { x: 0, y: 0, z: 0 }, at);
    expect(motion.speed).toBeLessThan(0.01);
  });

  it('ignore une image sans durée', () => {
    const motion = new Motion();
    motion.step(0, { x: 0, y: 0, z: 0 });
    motion.step(0, { x: 5, y: 0, z: 0 });
    expect(motion.speed).toBe(0);
    expect(approachFactor(0)).toBe(0);
    expect(approachFactor(RESPONSE)).toBeCloseTo(1 - Math.exp(-1));
  });
});

describe('ce que le corps en montre', () => {
  it('pique du nez en plongeant, se redresse en remontant', () => {
    expect(bodyPitch(1.5, 0)).toBe(0);
    expect(bodyPitch(1, -1)).toBeCloseTo(-Math.PI / 4);
    expect(bodyPitch(1, 1)).toBeCloseTo(Math.PI / 4);
    // Le canard : arrêté, il descend quand même tête la première.
    expect(bodyPitch(0, -0.6)).toBeLessThan(-0.9 + 1e-9);
    expect(bodyPitch(0, -5)).toBe(-MAX_PITCH);
    expect(bodyPitch(0, 5)).toBe(MAX_PITCH);
  });

  it('bat des jambes plus vite et plus large quand il file', () => {
    expect(kickRate(0)).toBeLessThan(kickRate(1));
    expect(kickRate(2)).toBe(kickRate(5));
    expect(kickAmplitude(0)).toBeLessThan(kickAmplitude(1.5));
    expect(kickAmplitude(1.5)).toBe(kickAmplitude(3));
  });
});

describe('la place au-dessus du fond', () => {
  it('ne plante ni la tête ni les palmes dans le carrelage', () => {
    for (const height of [0.32, 0.6, 1, 1.5]) {
      for (const pitch of [-MAX_PITCH, MAX_PITCH]) {
        const limited = limitPitch(pitch, height);
        // Le point le plus bas : la crosse s'il pique, les palmes sinon.
        const low =
          limited < 0
            ? height + REACH.front * Math.sin(limited)
            : height - REACH.back * Math.sin(limited);
        expect(low).toBeGreaterThanOrEqual(REACH.clearance - 1e-9);
      }
    }
    // Au ras du fond, le canard s'aplatit ; loin du fond, rien ne change.
    expect(limitPitch(-MAX_PITCH, 0.32)).toBeGreaterThan(-0.25);
    expect(limitPitch(-MAX_PITCH, 2)).toBe(-MAX_PITCH);
    expect(limitPitch(0.3, 0)).toBe(0);
  });
});

describe('la tête vers le palet', () => {
  it('tourne vers la cible, dans les limites du cou', () => {
    const ahead = lookAngles({ x: 1, y: 0, z: 0 });
    expect(ahead.yaw).toBeCloseTo(0);
    expect(ahead.pitch).toBeCloseTo(0);
    // À droite (−z), la tête tourne dans le sens d'une rotation positive.
    expect(lookAngles({ x: 1, y: 0, z: -0.5 }).yaw).toBeCloseTo(Math.atan(0.5));
    // De côté, elle tourne tant que le cou le permet.
    expect(lookAngles({ x: 0, y: 0, z: -1 }).yaw).toBe(NECK.yaw);
    expect(lookAngles({ x: 0, y: 0, z: 1 }).yaw).toBe(-NECK.yaw);
    // Derrière, elle ne voit plus la cible et revient vers l'avant, sans
    // saut au passage des 115°.
    const edge = lookAngles({
      x: Math.cos(BEHIND),
      y: 0,
      z: -Math.sin(BEHIND),
    });
    expect(edge.yaw).toBeCloseTo(NECK.yaw);
    expect(lookAngles({ x: -1, y: 0.5, z: -0.001 }).yaw).toBeLessThan(0.01);
    expect(lookAngles({ x: -1, y: 0.5, z: -0.001 }).pitch).toBeLessThan(0.01);
    expect(lookAngles({ x: -1, y: 0, z: -0.5 }).yaw).toBeGreaterThan(0);
    expect(lookAngles({ x: -1, y: 0, z: -0.5 }).yaw).toBeLessThan(NECK.yaw);
    // En dessous, le menton baisse, pas plus que le cou ne plie.
    expect(lookAngles({ x: 1, y: -1, z: 0 }).pitch).toBe(-NECK.down);
    expect(lookAngles({ x: 2, y: 0.5, z: 0 }).pitch).toBeCloseTo(
      Math.atan(0.25)
    );
    expect(lookAngles({ x: 0, y: 0, z: 0 })).toEqual({ yaw: 0, pitch: 0 });
  });
});
