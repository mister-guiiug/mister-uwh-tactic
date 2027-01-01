import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  EYE,
  eyeball,
  faceGeometries,
  hosePath,
  LENS,
  MOUTHPIECE,
  SKULL_RADIUS,
  SKULL_SCALE,
  SNORKEL,
  snorkelBottom,
} from './face.ts';

const colors = {
  white: new THREE.Color(1, 1, 1),
  iris: new THREE.Color(0, 1, 0),
  pupil: new THREE.Color(0, 0, 0),
};

/** Le carré de la distance au centre du crâne, rapportée à son ellipsoïde. */
const inSkull = (x: number, y: number, z: number) =>
  (x / (SKULL_RADIUS * SKULL_SCALE[0])) ** 2 +
  (y / (SKULL_RADIUS * SKULL_SCALE[1])) ** 2 +
  (z / (SKULL_RADIUS * SKULL_SCALE[2])) ** 2;

describe('le visage', () => {
  it('colore l’œil : pupille au centre du regard, iris autour, blanc derrière', () => {
    const geometry = eyeball(colors);
    const position = geometry.getAttribute('position');
    const color = geometry.getAttribute('color');
    const p = new THREE.Vector3();
    const seen = new Set<string>();
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).normalize();
      const rgb = [color.getX(i), color.getY(i), color.getZ(i)].join(',');
      seen.add(rgb);
      if (p.x > 0.99) expect(rgb).toBe('0,0,0');
      if (p.x < 0) expect(rgb).toBe('1,1,1');
    }
    // Les trois teintes : sans la rotation du pôle vers le regard, l'iris
    // n'aurait qu'une poignée de sommets, en carré.
    expect(seen).toEqual(new Set(['0,0,0', '0,1,0', '1,1,1']));
    let iris = 0;
    for (let i = 0; i < position.count; i++) {
      if (color.getY(i) === 1 && color.getX(i) === 0) iris++;
    }
    expect(iris).toBeGreaterThanOrEqual(16);
  });

  it('enchâsse les yeux dans le crâne, derrière la vitre', () => {
    // Le centre de l'œil dans le crâne, le devant dehors.
    expect(inSkull(EYE.x, EYE.y, EYE.z)).toBeLessThan(1);
    expect(inSkull(EYE.x + EYE.radius, EYE.y, EYE.z)).toBeGreaterThan(1);
    // La vitre devant les yeux, assez grande pour les deux.
    expect(LENS.x).toBeGreaterThan(EYE.x + EYE.radius);
    expect(LENS.halfWidth).toBeGreaterThan(EYE.z + EYE.radius);
    expect(LENS.halfHeight).toBeGreaterThan(
      Math.abs(EYE.y - LENS.y) + EYE.radius
    );
  });

  it('raccorde l’embout, dans la bouche, au bas du tuba', () => {
    const bottom = snorkelBottom();
    // Le bout bas du tuba : la moitié de sa longueur, penchée, sous son centre.
    expect(bottom.y).toBeCloseTo(
      SNORKEL.centre[1] - (SNORKEL.length / 2) * Math.cos(SNORKEL.tilt)
    );
    expect(bottom.x).toBeCloseTo(
      SNORKEL.centre[0] + (SNORKEL.length / 2) * Math.sin(SNORKEL.tilt)
    );
    const path = hosePath();
    expect(path.getPoint(1).distanceTo(bottom)).toBeLessThan(1e-9);
    const start = path.getPoint(0);
    expect(start.y).toBeCloseTo(MOUTHPIECE.y);
    expect(Math.abs(start.x - MOUTHPIECE.x)).toBeLessThan(0.01);
    // Le tube reste hors de la tête : il longe la joue, il ne la traverse pas.
    for (let t = 0.2; t < 1; t += 0.1) {
      const p = path.getPoint(t);
      expect(inSkull(p.x, p.y, p.z)).toBeGreaterThan(1);
    }
  });

  it('fond chaque matériau en une géométrie, normales comprises', () => {
    const face = faceGeometries(colors);
    for (const geometry of [face.head, face.mask, face.snorkel, face.ears]) {
      expect(geometry.getAttribute('normal')).toBeDefined();
      expect(geometry.getAttribute('uv')).toBeUndefined();
    }
    expect(face.eyes.getAttribute('color')).toBeDefined();
    // Deux yeux, symétriques.
    face.eyes.computeBoundingBox();
    const box = face.eyes.boundingBox!;
    expect(box.max.z).toBeCloseTo(-box.min.z);
    expect(box.max.z).toBeCloseTo(EYE.z + EYE.radius, 3);
    Object.values(face).forEach(g => g.dispose());
  });
});
