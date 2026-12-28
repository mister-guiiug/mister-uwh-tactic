import * as THREE from 'three';

/**
 * LES REFLETS PLANAIRES DE LA SURFACE (ADR 0052).
 *
 * La surface de l'eau est un plan : ce qu'elle reflète est la scène vue par
 * une caméra MIROIR, symétrique de la vraie par rapport à ce plan. Une image
 * de plus par trame, à demi-résolution, que le matériau de l'eau lit en
 * projetant chacun de ses points par la caméra miroir.
 *
 * Deux mélanges, selon le côté où l'on se tient :
 * - au-dessus, Fresnel (Schlick, F0 = 0,02 pour l'eau) : presque rien à la
 *   verticale, un miroir en vue rasante — la tribune voit le fond, l'œil au
 *   ras de l'eau voit le plafond ;
 * - dessous, la RÉFLEXION TOTALE : au-delà de l'angle critique (48,6° pour
 *   l'eau), la surface est un miroir parfait du fond et des joueurs. Seul le
 *   cône de Snell, au-dessus de la tête, laisse voir dehors.
 *
 * Ne s'y reflète que ce qui est du même côté que la caméra : un plan de
 * coupe global écarte l'autre moitié du monde pendant le rendu miroir.
 */

const BIAS = new THREE.Matrix4().set(
  0.5,
  0,
  0,
  0.5,
  0,
  0.5,
  0,
  0.5,
  0,
  0,
  0.5,
  0.5,
  0,
  0,
  0,
  1
);

/**
 * LA CAMÉRA MIROIR : position, visée et « haut » réfléchis par le plan
 * horizontal `y = surfaceY`. Rend la matrice qui projette un point du monde
 * dans l'image miroir, en coordonnées de texture homogènes.
 */
export function mirrorCamera(
  camera: THREE.PerspectiveCamera,
  surfaceY: number,
  mirror: THREE.PerspectiveCamera,
  matrix: THREE.Matrix4
): void {
  camera.updateMatrixWorld();
  const reflect = (v: THREE.Vector3) => v.setY(2 * surfaceY - v.y);
  const position = new THREE.Vector3().setFromMatrixPosition(
    camera.matrixWorld
  );
  const forward = new THREE.Vector3(0, 0, -1).transformDirection(
    camera.matrixWorld
  );
  const target = reflect(position.clone().add(forward));
  // Le « haut » est une DIRECTION : réfléchi sans le décalage du plan.
  const up = new THREE.Vector3(0, 1, 0).transformDirection(camera.matrixWorld);
  up.y = -up.y;
  mirror.position.copy(reflect(position));
  mirror.up.copy(up);
  mirror.lookAt(target);
  mirror.projectionMatrix.copy(camera.projectionMatrix);
  mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
  mirror.updateMatrixWorld();
  mirror.matrixWorldInverse.copy(mirror.matrixWorld).invert();
  matrix
    .copy(BIAS)
    .multiply(mirror.projectionMatrix)
    .multiply(mirror.matrixWorldInverse);
}

export class WaterReflection {
  readonly target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
  });
  private readonly mirror = new THREE.PerspectiveCamera();
  private readonly uniforms = {
    uReflection: { value: this.target.texture },
    uReflMatrix: { value: new THREE.Matrix4() },
    uReflUnder: { value: 0 },
    uReflOn: { value: 0 },
  };
  private readonly above = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly below = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);

  setSize(width: number, height: number): void {
    this.target.setSize(
      Math.max(1, Math.round(width / 2)),
      Math.max(1, Math.round(height / 2))
    );
  }

  /** Greffe le reflet au matériau de l'eau ; il garde son éclairage. */
  patch(material: THREE.MeshStandardMaterial): void {
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform mat4 uReflMatrix;\nvarying vec4 vRefl;'
        )
        .replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nvRefl = uReflMatrix * modelMatrix * vec4(transformed, 1.0);'
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          [
            '#include <common>',
            'uniform sampler2D uReflection;',
            'uniform float uReflUnder;',
            'uniform float uReflOn;',
            'varying vec4 vRefl;',
          ].join('\n')
        )
        .replace(
          '#include <opaque_fragment>',
          /* glsl */ `#include <opaque_fragment>
          if (uReflOn > 0.5) {
            // La houle tord le reflet : la normale décale la lecture.
            vec2 ruv = vRefl.xy / vRefl.w + normal.xy * 0.035;
            vec3 refl = texture2D(uReflection, clamp(ruv, 0.001, 0.999)).rgb;
            float c = abs(dot(normalize(geometryNormal), geometryViewDir));
            float fres = 0.02 + 0.98 * pow(1.0 - c, 5.0);
            if (uReflUnder > 0.5) fres = mix(1.0, fres, smoothstep(0.62, 0.7, c));
            gl_FragColor.rgb = mix(gl_FragColor.rgb, refl, fres);
            gl_FragColor.a = mix(gl_FragColor.a, 1.0, fres);
          }`
        );
    };
    material.customProgramCacheKey = () => 'uwh-reflet-surface';
    material.needsUpdate = true;
  }

  /** Éteint le reflet sans recompiler : l'eau redevient ce qu'elle était. */
  set enabled(on: boolean) {
    this.uniforms.uReflOn.value = on ? 1 : 0;
  }

  /**
   * L'IMAGE MIROIR DE CETTE TRAME. L'eau est cachée pendant ce rendu (elle se
   * refléterait elle-même), et `hidden` aussi : les étiquettes, les flèches,
   * l'anneau de sélection annotent le tableau, ils ne sont pas DANS le
   * bassin — reflétés, ils doublaient chaque nom à la surface. L'ombre n'est
   * pas recalculée : celle de la
   * trame précédente suffit à un reflet, et la passer coûterait une
   * deuxième carte d'ombre par trame.
   */
  update(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    water: THREE.Object3D,
    surfaceY: number,
    hidden: readonly THREE.Object3D[] = []
  ): void {
    const under = camera.position.y < surfaceY;
    mirrorCamera(
      camera,
      surfaceY,
      this.mirror,
      this.uniforms.uReflMatrix.value
    );
    this.uniforms.uReflUnder.value = under ? 1 : 0;
    const plane = under ? this.below : this.above;
    plane.constant = under ? surfaceY : -surfaceY;

    const previousTarget = renderer.getRenderTarget();
    const previousPlanes = renderer.clippingPlanes;
    const autoUpdate = renderer.shadowMap.autoUpdate;
    const shown = hidden.map(object => object.visible);
    for (const object of hidden) object.visible = false;
    water.visible = false;
    renderer.clippingPlanes = [plane];
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.target);
    renderer.render(scene, this.mirror);
    renderer.setRenderTarget(previousTarget);
    renderer.shadowMap.autoUpdate = autoUpdate;
    renderer.clippingPlanes = previousPlanes;
    water.visible = true;
    hidden.forEach((object, i) => (object.visible = shown[i]!));
  }

  dispose(): void {
    this.target.dispose();
  }
}
