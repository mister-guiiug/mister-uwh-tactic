import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  ANKLE_FROM_KNEE,
  ARM,
  bodyGeometries,
  KNEE,
  LEG,
  loft,
  slice,
  stationAt,
  TORSO,
  type Station,
} from './body.ts';

const widest = (stations: readonly Station[], from: number, to: number) =>
  Math.max(...stations.filter(s => s.x >= from && s.x <= to).map(s => 2 * s.w));

describe('les sections du corps', () => {
  it('interpole entre deux sections et borne aux bouts', () => {
    const line = [
      { x: 0, w: 0.1, d: 0.2, y: 0 },
      { x: 1, w: 0.3, d: 0.4, y: 0.1 },
    ];
    const mid = stationAt(line, 0.5);
    expect(mid.w).toBeCloseTo(0.2);
    expect(mid.d).toBeCloseTo(0.3);
    expect(mid.y).toBeCloseTo(0.05);
    expect(stationAt(line, -1).w).toBe(0.1);
    expect(stationAt(line, 2).w).toBe(0.3);
  });

  it('découpe une tranche, bouts compris, gonflée et déplacée', () => {
    const part = slice(TORSO, -0.35, -0.2, { inflate: 0.01, shift: 1 });
    expect(part[0]?.x).toBeCloseTo(0.65);
    expect(part[part.length - 1]?.x).toBeCloseTo(0.8);
    expect(part[0]?.w).toBeCloseTo(stationAt(TORSO, -0.35).w + 0.01);
  });

  it('a la carrure d’un adulte : épaules larges, taille plus étroite', () => {
    const shoulders = widest(TORSO, 0.15, 0.3);
    const waist = stationAt(TORSO, -0.17).w * 2;
    const hips = widest(TORSO, -0.35, -0.25);
    expect(shoulders).toBeGreaterThan(0.36);
    expect(shoulders).toBeLessThan(0.44);
    expect(waist).toBeLessThan(hips);
    expect(waist).toBeLessThan(shoulders);
    // Le mollet bombe sous le genou, la cheville s'affine.
    expect(stationAt(LEG, -0.55).d).toBeGreaterThan(stationAt(LEG, KNEE).d);
    expect(stationAt(LEG, -0.81).d).toBeLessThan(stationAt(LEG, KNEE).d);
    // L'avant-bras s'élargit après le coude, le poignet est plus large
    // qu'épais.
    expect(stationAt(ARM, 0.34).w).toBeGreaterThan(stationAt(ARM, 0.27).w);
    expect(stationAt(ARM, 0.48).w).toBeGreaterThan(stationAt(ARM, 0.48).d);
  });
});

describe('le maillage', () => {
  it('ferme les deux bouts et tourne ses faces vers l’extérieur', () => {
    const stations = slice(TORSO, -0.3, 0.3);
    const segments = 12;
    const geometry = loft(stations, segments);
    const position = geometry.getAttribute('position');
    expect(position.count).toBe(stations.length * segments + 2);
    const index = geometry.getIndex();
    expect(index?.count).toBe(((stations.length - 1) * 2 + 2) * segments * 3);

    // Chaque face du flanc : sa normale géométrique s'écarte de l'axe.
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const outward = new THREE.Vector3();
    const side = (stations.length - 1) * 2 * segments;
    for (let f = 0; f < side; f++) {
      a.fromBufferAttribute(position, index!.getX(f * 3));
      b.fromBufferAttribute(position, index!.getX(f * 3 + 1));
      c.fromBufferAttribute(position, index!.getX(f * 3 + 2));
      normal.subVectors(b, a).cross(c.clone().sub(a));
      const centre = a.clone().add(b).add(c).divideScalar(3);
      const axis = stationAt(stations, centre.x);
      outward.set(0, centre.y - (axis.y ?? 0), centre.z);
      expect(normal.dot(outward)).toBeGreaterThan(0);
    }
    // Les deux bouts : la tête vers +x, les pieds vers −x.
    const caps = index!.count / 3 - side;
    let ends = 0;
    for (let f = side; f < side + caps; f++) {
      a.fromBufferAttribute(position, index!.getX(f * 3));
      b.fromBufferAttribute(position, index!.getX(f * 3 + 1));
      c.fromBufferAttribute(position, index!.getX(f * 3 + 2));
      normal.subVectors(b, a).cross(c.clone().sub(a));
      ends += Math.sign(normal.x) * Math.sign(a.x);
    }
    expect(ends).toBe(caps);
  });

  it('tient dans les dimensions des sections', () => {
    const geometry = loft(TORSO, 16);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    expect(box.min.x).toBeCloseTo(TORSO[0]!.x);
    expect(box.max.z).toBeCloseTo(Math.max(...TORSO.map(s => s.w)), 2);
  });

  it('fait chevaucher cuisse et mollet au genou, et chausse la palme au pied', () => {
    const body = bodyGeometries();
    body.thigh.computeBoundingBox();
    body.shin.computeBoundingBox();
    // Le mollet est dans le repère du genou : il remonte au-dessus (x > 0),
    // la cuisse descend en dessous (x < KNEE).
    expect(body.thigh.boundingBox!.min.x).toBeLessThan(KNEE);
    expect(body.shin.boundingBox!.max.x).toBeGreaterThan(0);
    // La palme chausse le pied : la jambe s'arrête dans la poche, au-delà
    // de la cheville.
    expect(body.shin.boundingBox!.min.x).toBeLessThan(ANKLE_FROM_KNEE);
    expect(body.shin.boundingBox!.min.x).toBeGreaterThan(ANKLE_FROM_KNEE - 0.1);
    Object.values(body).forEach(g => g.dispose());
  });
});
