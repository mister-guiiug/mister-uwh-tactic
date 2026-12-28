import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BREATH_DEPTH, BubbleField } from './bubbles.ts';
import { isSoftwareRenderer } from './capability.ts';
import { blendLook, LOOK_ABOVE, LOOK_BELOW, underwaterness } from './look.ts';
import { lightInWater } from './post.ts';
import { mirrorCamera } from './reflection.ts';
import { tileMaps, type TileSpec } from './tiles.ts';

/**
 * Ce que ces tests figent : LES CALCULS DES EFFETS 3D (ADR 0052), ceux qui
 * se vérifient sans carte graphique. Les shaders, eux, sont vus par l'e2e
 * qui photographie la vue 3D.
 */

/** Un hasard rejouable : le même tirage à chaque passage. */
function seeded(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

describe('l’étalonnage', () => {
  it('au-dessus de la surface, le réglage d’au-dessus ; dessous, celui de dessous', () => {
    expect(underwaterness(3, 2)).toBe(0);
    expect(underwaterness(1, 2)).toBe(1);
    expect(underwaterness(2, 2)).toBeCloseTo(0.5);
  });

  it('le fondu passe d’un réglage à l’autre sans saut', () => {
    expect(blendLook(LOOK_ABOVE, LOOK_BELOW, 0)).toEqual(LOOK_ABOVE);
    expect(blendLook(LOOK_ABOVE, LOOK_BELOW, 1)).toEqual(LOOK_BELOW);
    const mid = blendLook(LOOK_ABOVE, LOOK_BELOW, 0.5);
    expect(mid.vignette).toBeCloseTo(
      (LOOK_ABOVE.vignette + LOOK_BELOW.vignette) / 2
    );
    expect(blendLook(LOOK_ABOVE, LOOK_BELOW, 7)).toEqual(LOOK_BELOW);
  });

  it('au-dessus, l’étalonnage ne teinte pas : le bleu de l’eau reste celui du tableau', () => {
    for (const k of LOOK_ABOVE.tint) expect(Math.abs(k - 1)).toBeLessThan(0.02);
  });
});

describe('les bulles', () => {
  const SURFACE = 2;

  it('un nageur au fond en émet ; un nageur qui respire en surface, non', () => {
    const field = new BubbleField(64, seeded());
    // À chaque image, pas seulement à la fin : une bulle née si près de la
    // surface y crève en quelques images.
    let most = 0;
    for (let i = 0; i < 200; i++) {
      field.step(
        1 / 30,
        [{ x: 0, y: SURFACE - BREATH_DEPTH / 2, z: 0 }],
        SURFACE,
        i / 30
      );
      most = Math.max(most, field.count());
    }
    expect(most).toBe(0);
    for (let i = 0; i < 200; i++) {
      field.step(1 / 30, [{ x: 0, y: 0.4, z: 0 }], SURFACE, i / 30);
    }
    expect(field.count()).toBeGreaterThan(0);
  });

  it('elles montent, et crèvent à la surface', () => {
    const field = new BubbleField(64, seeded(7));
    for (let i = 0; i < 120; i++) {
      field.step(1 / 30, [{ x: 0, y: 0.4, z: 0 }], SURFACE, i / 30);
    }
    for (let i = 0; i < field.capacity; i++) {
      if (field.alive[i]) {
        expect(field.position[i * 3 + 1]).toBeGreaterThan(0.3);
        expect(field.position[i * 3 + 1]).toBeLessThan(SURFACE);
      }
    }
    // Plus personne n'émet : dix secondes plus tard, tout est remonté.
    for (let i = 0; i < 300; i++) field.step(1 / 30, [], SURFACE, 4 + i / 30);
    expect(field.count()).toBe(0);
  });

  it('jamais plus que la place prévue', () => {
    const field = new BubbleField(16, seeded(3));
    const crowd = Array.from({ length: 12 }, (_, k) => ({
      x: k,
      y: 0.4,
      z: 0,
    }));
    for (let i = 0; i < 300; i++) field.step(1 / 30, crowd, SURFACE, i / 30);
    expect(field.count()).toBeLessThanOrEqual(16);
  });
});

describe('le carrelage en PBR', () => {
  const spec: TileSpec = {
    size: 64,
    tiles: 4,
    grout: 0.1,
    color: '#a0d8e8',
    groutColor: '#ffffff',
    jitter: 0,
    roughTile: 0.2,
    roughGrout: 0.9,
    bump: 6,
  };
  const maps = tileMaps(spec);
  const px = (x: number, y: number) => (y * spec.size + x) * 4;

  it('le joint est mat, le carreau brillant', () => {
    const centre = px(8, 8);
    const joint = px(0, 8);
    expect(maps.roughness[centre + 1]! / 255).toBeCloseTo(0.2, 1);
    expect(maps.roughness[joint + 1]! / 255).toBeGreaterThan(0.8);
  });

  it('au milieu d’un carreau, la normale regarde droit devant', () => {
    const centre = px(8, 8);
    expect(maps.normal[centre]).toBeCloseTo(128, -1);
    expect(maps.normal[centre + 1]).toBeCloseTo(128, -1);
    expect(maps.normal[centre + 2]).toBe(255);
  });

  it('au chanfrein, elle penche : le relief se voit', () => {
    const bevel = px(2, 8);
    expect(Math.abs(maps.normal[bevel]! - 128)).toBeGreaterThan(20);
  });

  it('le motif se raccorde : le bord gauche continue le bord droit', () => {
    for (let y = 0; y < spec.size; y++) {
      const left = maps.albedo[px(0, y)]!;
      const right = maps.albedo[px(spec.size - 1, y)]!;
      expect(Math.abs(left - right)).toBeLessThan(12);
    }
  });
});

describe('la caméra miroir', () => {
  const SURFACE = 2;
  const camera = new THREE.PerspectiveCamera(50, 1.5, 0.05, 250);
  camera.position.set(3, 9, 14);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  const mirror = new THREE.PerspectiveCamera();
  const matrix = new THREE.Matrix4();
  mirrorCamera(camera, SURFACE, mirror, matrix);

  const uv = (p: THREE.Vector3) => {
    const v = new THREE.Vector4(p.x, p.y, p.z, 1).applyMatrix4(matrix);
    return new THREE.Vector2(v.x / v.w, v.y / v.w);
  };

  it('est symétrique de la vraie par rapport à la surface', () => {
    expect(mirror.position.x).toBeCloseTo(3);
    expect(mirror.position.y).toBeCloseTo(2 * SURFACE - 9);
    expect(mirror.position.z).toBeCloseTo(14);
  });

  it('un objet et son reflet sur l’eau tombent au même endroit de l’image miroir', () => {
    // L'œil voit le reflet de O au point W de la surface, sur la droite qui
    // va de l'œil au symétrique de O.
    const o = new THREE.Vector3(-2, 4.5, 1);
    const image = o.clone().setY(2 * SURFACE - o.y);
    const eye = camera.position;
    const t = (eye.y - SURFACE) / (eye.y - image.y);
    const w = eye.clone().lerp(image, t);
    expect(w.y).toBeCloseTo(SURFACE);
    const a = uv(w);
    const b = uv(o);
    expect(a.x).toBeCloseTo(b.x, 5);
    expect(a.y).toBeCloseTo(b.y, 5);
  });

  it('un point de la surface que l’on voit tombe dans l’image miroir', () => {
    const p = uv(new THREE.Vector3(0, SURFACE, 0));
    expect(p.x).toBeGreaterThan(0);
    expect(p.x).toBeLessThan(1);
    expect(p.y).toBeGreaterThan(0);
    expect(p.y).toBeLessThan(1);
  });
});

describe('la lumière dans l’eau', () => {
  it('un soleil au zénith descend tout droit', () => {
    const d = lightInWater(new THREE.Vector3(0, 1, 0));
    expect(d.x).toBeCloseTo(0);
    expect(d.y).toBeCloseTo(-1);
  });

  it('réfractée, elle est plus verticale que le soleil n’est haut', () => {
    const toSun = new THREE.Vector3(-6, 22, 9).normalize();
    const inAir = toSun.clone().negate();
    const inWater = lightInWater(toSun);
    expect(inWater.y).toBeLessThan(inAir.y);
    // Snell : n₁ sin θ₁ = n₂ sin θ₂.
    const sinAir = Math.hypot(inAir.x, inAir.z);
    const sinWater = Math.hypot(inWater.x, inWater.z);
    expect(sinWater * 1.33).toBeCloseTo(sinAir, 5);
  });

  it('même rasant, il ne dépasse pas l’angle critique', () => {
    const d = lightInWater(new THREE.Vector3(1, 0.001, 0));
    const angle = Math.acos(-d.y);
    expect(angle).toBeLessThan(Math.asin(1 / 1.33) + 1e-3);
  });
});

describe('le rendu logiciel', () => {
  it('reconnaît les moteurs sans carte graphique', () => {
    for (const name of [
      'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
      'llvmpipe (LLVM 15.0.7, 256 bits)',
      'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0)',
    ]) {
      expect(isSoftwareRenderer(name)).toBe(true);
    }
  });

  it('laisse les vraies cartes, de bureau comme de téléphone', () => {
    for (const name of [
      'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'Adreno (TM) 640',
      'Mali-G78 MC14',
      'Apple GPU',
      'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)',
    ]) {
      expect(isSoftwareRenderer(name)).toBe(false);
    }
  });
});
