import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { drawPitchOnCanvas, GOAL_TRAY } from './pitch.ts';
import {
  FIN,
  FIN_COLOR,
  finOutline,
  GLOVE,
  SKIN,
  STICK,
  stickOutline,
  TEAM_GEAR,
  type Outline,
} from './equipment.ts';
import type { Frame, FramePlayer, FrameReferee } from './frame.ts';
import {
  ARROW,
  FACE,
  GEAR,
  GOAL,
  LIGHT,
  MARK,
  OFFICIAL,
  POOL,
  PUCK,
  SIGNAL,
  TEAM,
} from '../../design/tokens.ts';
import {
  POOL_MARGIN,
  PUCK_ID,
  type Arrow,
  type Display,
  type Pitch,
  type Point,
  type Team,
  type Word,
  type Zone,
} from './model.ts';
import { FLICK_HEIGHT } from './frame.ts';
import { zoneCentre } from './marks.ts';
import {
  ANKLE_FROM_KNEE,
  bodyGeometries,
  type BodyGeometries,
  KNEE,
} from './rendu3d/body.ts';
import {
  capNumberPatch,
  faceGeometries,
  type FaceGeometries,
  SKULL_SCALE,
} from './rendu3d/face.ts';
import {
  approachFactor,
  bodyPitch,
  kickAmplitude,
  kickRate,
  limitPitch,
  lookAngles,
  Motion,
} from './rendu3d/attitude.ts';
import { BubbleField, type Emitter } from './rendu3d/bubbles.ts';
import {
  effectsForced,
  isSoftwareRenderer,
  rendererName,
} from './rendu3d/capability.ts';
import { natatoriumEnvironment } from './rendu3d/environment.ts';
import {
  blendLook,
  LOOK_ABOVE,
  LOOK_BELOW,
  underwaterness,
} from './rendu3d/look.ts';
import { lightInWater, PostEffects } from './rendu3d/post.ts';
import { WaterReflection } from './rendu3d/reflection.ts';
import { tileTextures, type TileSpec } from './rendu3d/tiles.ts';

/**
 * LE BASSIN EN TROIS DIMENSIONS, en three.js nu.
 *
 * Ni React Three Fiber, ni drei : la scène est un objet impératif que le
 * composant `Pool3D` crée, nourrit d'images (`update`) et détruit. Deux
 * raisons. Le poids, d'abord : three.js seul est déjà le plus gros morceau de
 * l'application, et il n'est chargé qu'à l'ouverture de la vue 3D. Le modèle,
 * ensuite : la scène ne possède aucun état métier — elle dessine l'image que
 * lui donne `frameAt`, exactement comme le tableau 2D, et rend les gestes
 * (sélection, déplacement) au même magasin.
 *
 * Repère : le terrain est centré sur l'origine. `x` du terrain → `x` du
 * monde, `y` du terrain → `z` du monde, la hauteur est `y`, le fond du bassin
 * à 0 et la surface à `pitch.depth`. Un angle de terrain `a` (sens horaire vu
 * de dessus) devient une rotation de `−a` autour de `y`.
 */
export type CameraPreset = 'tribune' | 'dessus' | 'immersion' | 'suivi';

export interface SceneCallbacks {
  onSelect: (id: string | null) => void;
  onMove: (id: string, point: Point) => void;
  /**
   * Un glisser commence vraiment, puis finit : l'enregistrement en direct
   * ouvre une étape au premier, mesure la pause au second (ADR 0025). Comme
   * dans le tableau 2D — une fonctionnalité n'existe pas dans une seule vue.
   */
  onGestureStart?: () => void;
  onGestureEnd?: () => void;
}

export interface SceneInput {
  pitch: Pitch;
  frame: Frame;
  display: Display;
  selected: string | null;
  labelOf: (token: FramePlayer | FrameReferee) => string;
  distanceLabel: (metres: number) => string;
  /** Les flèches de l'étape affichée. */
  arrows: Arrow[];
  /**
   * Les chemins parcourus depuis l'étape précédente ; `control`, le point de
   * contrôle d'une nage courbe (`curve.ts`).
   */
  trails: { from: Point; to: Point; control?: Point }[];
  /** Les zones et les mots de l'étape affichée (ADR 0026), au fond. */
  zones: Zone[];
  words: Word[];
}

/**
 * LE MODE ÉCONOMIE : ni ombres, ni caustiques, ni houle, une définition
 * d'un pixel par pixel. Au bord du bassin, sur un téléphone modeste, c'est
 * la batterie qui décide de la fin de la séance.
 */
export interface SceneOptions {
  reducedMotion: boolean;
  eco: boolean;
}

const DECK_HEIGHT = 0.35;
/** Hauteur d'un joueur sous l'eau, au ras du palet. */
const UNDERWATER_Y = 0.32;
const FOV_TILT = (40 * Math.PI) / 180;
const FOV_HALF_ANGLE = (32 * Math.PI) / 180;
const FOV_LENGTH = 6.5;

/** Les couleurs viennent de `design/tokens.ts`, comme celles du tableau. */
const COLORS = {
  water: POOL.water3d,
  line: POOL.line,
  goalBlanc: TEAM.blanc.body,
  goalNoir: TEAM.noir.body,
  referee: OFFICIAL.shirt,
  trousers: OFFICIAL.trousers,
  snorkel: GEAR.snorkel,
  mask: GEAR.mask,
  accent: SIGNAL.selection3d,
  puck: PUCK.body3d,
  puckHalo: PUCK.halo,
  tile: POOL.tile,
  deck: POOL.deck3d,
  above: POOL.above,
  below: POOL.below,
};

/** `hex` éclairci (`dl` > 0) ou assombri (`dl` < 0), en luminosité HSL. */
const shade = (hex: string, dl: number) =>
  '#' + new THREE.Color(hex).offsetHSL(0, 0, dl).getHexString();

/**
 * LE CARRELAGE (ADR 0052) : des carreaux de 25 cm, quatre par mètre — la
 * répétition d'une texture vaut un mètre. Les parois brillent, le fond un
 * peu moins (le tracé du terrain doit rester lisible), la plage est mate.
 */
const WALL_TILES: TileSpec = {
  size: 256,
  tiles: 4,
  grout: 0.07,
  color: COLORS.tile,
  groutColor: shade(COLORS.tile, 0.06),
  jitter: 0.05,
  roughTile: 0.2,
  roughGrout: 0.85,
  bump: 6,
};
const FLOOR_TILES: TileSpec = {
  ...WALL_TILES,
  roughTile: 0.5,
  roughGrout: 0.9,
};
/** La plage : des dalles de 50 cm, la texture vaut deux mètres. */
const DECK_TILES: TileSpec = {
  size: 256,
  tiles: 4,
  grout: 0.05,
  color: COLORS.deck,
  groutColor: shade(COLORS.deck, -0.14),
  jitter: 0.08,
  roughTile: 0.75,
  roughGrout: 0.95,
  bump: 4,
};

/**
 * L'APPAREIL SUIT-IL ? Les effets coûtent deux rendus de la scène et neuf
 * passes par image. Passé une demi-seconde de mise en route (les shaders se
 * compilent), on mesure deux secondes : si l'image moyenne dépasse 1/30 s,
 * les effets s'éteignent pour la séance — la vue d'avant vaut mieux qu'une
 * vue belle qui saccade sous le doigt.
 *
 * EN SECONDES, PAS EN IMAGES : un appareil qui met deux secondes par image
 * aurait attendu des minutes qu'on ait compté 140 images. Mesuré dans le
 * navigateur des tests, qui rend en logiciel.
 */
const PACE = { warmup: 0.5, window: 2, slow: 1 / 30 };

const toRadians = (deg: number) => (deg * Math.PI) / 180;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Le centre du crâne, le long du corps couché. */
const HEAD_AT = 0.55;
/** L'arbitre de bord debout : hanches à 93 cm, le tout ramené à 1,75 m. */
const STANDING_HIP = 0.93;
const STANDING_SCALE = 0.93;

/** Le palet vu depuis la tête, recalculé à chaque image. */
const LOOK = new THREE.Vector3();

/** Une étiquette toujours face caméra : un sprite et son canevas. */
class Label {
  readonly sprite: THREE.Sprite;
  private readonly canvas = document.createElement('canvas');
  private readonly texture: THREE.CanvasTexture;
  private text = '';

  constructor(private readonly color: string = POOL.ink) {
    this.canvas.width = 256;
    this.canvas.height = 64;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    // TAILLE CONSTANTE À L'ÉCRAN : vu de la tribune, une étiquette à
    // l'échelle du bassin ne fait que quelques pixels.
    const material = new THREE.SpriteMaterial({
      map: this.texture,
      depthTest: false,
      transparent: true,
      sizeAttenuation: false,
    });
    this.sprite = new THREE.Sprite(material);
    this.sprite.scale.set(0.16, 0.04, 1);
    this.sprite.renderOrder = 10;
  }

  set(text: string) {
    if (text === this.text) return;
    this.text = text;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 256, 64);
    if (!text) {
      this.texture.needsUpdate = true;
      return;
    }
    ctx.font = '600 34px system-ui, sans-serif';
    const width = Math.min(248, ctx.measureText(text).width + 28);
    ctx.fillStyle = SIGNAL.light;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.roundRect((256 - width) / 2, 8, width, 48, 24);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = this.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 33, 236);
    this.texture.needsUpdate = true;
  }

  dispose() {
    this.texture.dispose();
    this.sprite.material.dispose();
  }
}

/**
 * UN NAGEUR, tête vers +x, dos vers +y, main droite vers +z.
 *
 * En slip de bain, comme on joue : la peau, le slip et le bonnet de
 * water-polo à la couleur de l'équipe (blanc, ou bleu pour les Noirs), le
 * masque, le tuba, le gant sur la main de la crosse, la crosse à crochet et
 * les palmes longues — mesures dans `equipment.ts`, que le tableau 2D lit
 * aussi.
 *
 * Bras et jambes sont montés sur des pivots : la même figure passe de la
 * nage en surface (bras écartés) à la position de jeu sous l'eau (bras
 * tendus, crosse devant) selon `surfaceness`, et les palmes battent.
 */
class Swimmer {
  readonly root = new THREE.Group();
  readonly label: Label;
  private readonly stickArm = new THREE.Group();
  private readonly freeArm = new THREE.Group();
  /** Le corps couché, incliné d'un bloc quand il plonge ou remonte. */
  private readonly body = new THREE.Group();
  private readonly legs: { hip: THREE.Group; knee: THREE.Group }[] = [];
  private head: THREE.Group | null = null;
  /** Le repère aplati du bonnet, où se pose le numéro (joueurs seulement). */
  private capShape: THREE.Group | null = null;
  private capNumber: THREE.Mesh | null = null;
  private readonly motion = new Motion();
  /** La phase du battement, qui avance plus vite quand il file. */
  private beat = Math.random() * Math.PI * 2;
  private amplitude = kickAmplitude(0);
  private stick: THREE.Mesh | null = null;
  private side = 1;
  fov: THREE.Mesh | null = null;

  constructor(
    readonly id: string,
    kind: RigKind,
    materials: Materials
  ) {
    this.root.userData.id = id;
    this.label = new Label(
      kind === 'arbitre' || kind === 'bord' ? OFFICIAL.label : POOL.ink
    );
    this.root.add(this.label.sprite);
    if (kind === 'bord') {
      this.buildStanding(materials);
      return;
    }
    this.label.sprite.position.y = 0.75;
    this.root.add(this.body);
    const team = kind === 'arbitre' ? null : kind;
    const add = (
      geometry: THREE.BufferGeometry,
      material: THREE.Material,
      parent: THREE.Object3D = this.body
    ) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = true;
      parent.add(mesh);
      return mesh;
    };

    // Le corps : la peau, et un maillot rouge pour l'arbitre aquatique.
    add(materials.geo.torso, team ? materials.skin : materials.referee);
    const briefs =
      team === 'blanc'
        ? materials.briefsBlanc
        : team === 'noir'
          ? materials.briefsNoir
          : materials.referee;
    add(materials.geo.briefs, briefs);
    add(materials.geo.neck, materials.skin);

    // La tête, relevée pour voir devant : bonnet, masque et tuba.
    const cap =
      team === 'blanc'
        ? materials.capBlanc
        : team === 'noir'
          ? materials.capNoir
          : materials.referee;
    const { head, shape } = buildHead(materials, cap);
    head.position.x = HEAD_AT;
    this.body.add(head);
    this.head = head;
    this.capShape = team ? shape : null;

    // Les jambes : la cuisse à la hanche, le mollet au genou, la palme de
    // 50 cm au pied.
    for (const z of [-0.09, 0.09]) {
      const hip = new THREE.Group();
      hip.position.set(-0.28, 0, z);
      add(materials.geo.thigh, materials.skin, hip);
      add(materials.geo.briefsLeg, briefs, hip);
      const knee = new THREE.Group();
      knee.position.x = KNEE;
      add(materials.geo.shin, materials.skin, knee);
      const fin = new THREE.Group();
      fin.position.x = ANKLE_FROM_KNEE;
      const pocket = add(materials.geo.pocket, materials.fin, fin);
      pocket.position.x = -0.08;
      const blade = add(materials.geo.fin, materials.fin, fin);
      blade.rotation.x = Math.PI / 2;
      knee.add(fin);
      hip.add(knee);
      this.body.add(hip);
      this.legs.push({ hip, knee });
    }

    for (const arm of [this.stickArm, this.freeArm]) {
      add(materials.geo.arm, materials.skin, arm);
      this.body.add(arm);
    }
    // La main nue : celle qui ne tient pas la crosse, ou les deux de
    // l'arbitre.
    for (const arm of team ? [this.freeArm] : [this.stickArm, this.freeArm]) {
      const hand = add(materials.geo.hand, materials.skin, arm);
      hand.position.x = 0.6;
    }
    if (team) {
      // Le gant de laine enduite de silicone, et son poignet.
      const glove = add(materials.geo.glove, materials.glove, this.stickArm);
      glove.position.set(0.56, 0, 0);
      glove.scale.set(1.5, 0.75, 1);
      const cuff = add(materials.geo.cuff, materials.cuff, this.stickArm);
      cuff.position.set(0.47, 0, 0);
      cuff.rotation.y = Math.PI / 2;
      // La crosse, talon dans le gant, crochet vers l'intérieur.
      const stick = add(
        materials.geo.stick,
        team === 'blanc' ? materials.stickBlanc : materials.stickNoir,
        this.stickArm
      );
      stick.position.set(0.5, 0, 0);
      stick.rotation.x = Math.PI / 2;
      this.stick = stick;
    } else {
      const cone = new THREE.Mesh(materials.geo.fov, materials.fov);
      cone.position.x = 0.62;
      cone.rotation.z = Math.PI / 2 - FOV_TILT;
      cone.renderOrder = 2;
      this.root.add(cone);
      this.fov = cone;
    }
  }

  /**
   * L'ARBITRE DE BORD, debout sur la plage, origine aux pieds, face à +x :
   * le même corps que les nageurs, redressé d'un quart de tour autour de z
   * (la tête, qui visait +x, vise le haut ; la poitrine regarde le jeu), en
   * maillot d'arbitre et pantalon, un bras tendu vers le jeu.
   */
  private buildStanding(materials: Materials) {
    const body = new THREE.Group();
    body.scale.setScalar(STANDING_SCALE);
    this.root.add(body);
    const upright = new THREE.Group();
    upright.rotation.z = Math.PI / 2;
    upright.position.y = STANDING_HIP + 0.28;
    body.add(upright);
    const add = (
      geometry: THREE.BufferGeometry,
      material: THREE.Material,
      parent: THREE.Object3D
    ) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = true;
      parent.add(mesh);
      return mesh;
    };
    add(materials.geo.torso, materials.referee, upright);
    // Le pantalon monte jusqu'aux hanches, où le slip des joueurs s'arrête.
    add(materials.geo.briefs, materials.trousers, upright);
    add(materials.geo.neck, materials.skin, upright);
    // Debout, le repère de la tête est celui du monde : visage vers le jeu.
    const { head } = buildHead(materials, null);
    head.position.y = STANDING_HIP + 0.28 + HEAD_AT;
    body.add(head);
    this.head = head;
    for (const z of [-0.1, 0.1]) {
      const hip = new THREE.Group();
      hip.position.set(-0.28, 0, z);
      add(materials.geo.thigh, materials.trousers, hip);
      add(materials.geo.briefsLeg, materials.trousers, hip);
      const knee = new THREE.Group();
      knee.position.x = KNEE;
      add(materials.geo.shin, materials.trousers, knee);
      hip.add(knee);
      upright.add(hip);
      const foot = add(materials.geo.pocket, materials.trousers, body);
      foot.position.set(0.05, 0.035, z);
      foot.scale.set(1.2, 0.75, 0.9);
    }
    // Dans le repère redressé, +x est le haut : le bras tendu vise le jeu un
    // peu sous l'horizontale, l'autre pend le long du corps.
    const arms: [number, number][] = [
      [0.2, -(Math.PI / 2 + 0.35)],
      [-0.2, Math.PI - 0.06],
    ];
    for (const [z, angle] of arms) {
      const arm = new THREE.Group();
      arm.position.set(0.3, 0, z);
      arm.rotation.z = angle;
      add(materials.geo.arm, materials.referee, arm);
      const hand = add(materials.geo.hand, materials.skin, arm);
      hand.position.x = 0.6;
      hand.rotation.x = Math.PI / 2;
      upright.add(arm);
    }
    this.label.sprite.position.y = 2.05;
  }

  /** Le numéro sur le bonnet : un matériau par équipe et par numéro. */
  setNumber(geometry: THREE.BufferGeometry, material: THREE.Material) {
    if (!this.capShape) return;
    if (!this.capNumber) {
      this.capNumber = new THREE.Mesh(geometry, material);
      this.capNumber.renderOrder = 1;
      this.capShape.add(this.capNumber);
    }
    this.capNumber.material = material;
  }

  setHanded(leftHanded: boolean) {
    this.side = leftHanded ? -1 : 1;
    // Un gaucher tient le miroir : le crochet tourne vers l'autre côté.
    if (this.stick) this.stick.scale.y = this.side;
  }

  /**
   * L'ATTITUDE (`rendu3d/attitude.ts`) : l'allure tirée des positions
   * successives règle le battement et l'inclinaison du corps ; la tête se
   * tourne vers le palet. `dt` nul (mouvements réduits) : la tête se pose
   * d'un coup, le corps reste à plat.
   */
  react(dt: number, puck: THREE.Vector3 | null) {
    if (this.legs.length > 0) {
      this.motion.step(dt, this.root.position);
      const { speed, climb } = this.motion;
      this.beat += dt * kickRate(speed);
      this.amplitude = kickAmplitude(speed);
      // Le fond du bassin est en y = 0.
      this.body.rotation.z = limitPitch(
        bodyPitch(speed, climb),
        this.root.position.y
      );
    }
    const head = this.head;
    const parent = head?.parent;
    if (!head || !parent) return;
    let yaw = 0;
    let pitch = 0;
    if (puck) {
      parent.updateWorldMatrix(true, false);
      const target = parent.worldToLocal(LOOK.copy(puck)).sub(head.position);
      ({ yaw, pitch } = lookAngles(target));
    }
    const k = dt > 0 ? approachFactor(dt) : 1;
    head.rotation.y += (yaw - head.rotation.y) * k;
    head.rotation.z += (pitch - head.rotation.z) * k;
  }

  /** `surfaceness` : 1 en surface, 0 sous l'eau. */
  pose(surfaceness: number) {
    if (this.legs.length === 0) return;
    const s = surfaceness;
    const side = this.side;
    this.stickArm.position.set(0.3, 0.01, 0.165 * side);
    this.freeArm.position.set(0.3, 0.01, -0.165 * side);
    // Rotation autour de y : un angle négatif écarte vers +z.
    this.stickArm.rotation.y = -side * lerp(0.06, 1.15, s);
    this.freeArm.rotation.y = side * lerp(0.3, 1.15, s);
    // Le battement part de la hanche ; le genou suit en retard, plié quand
    // la jambe remonte, tendu quand elle frappe. Un angle négatif plie : le
    // talon monte vers le dos.
    this.legs.forEach(({ hip, knee }, i) => {
      const beat = this.beat + i * Math.PI;
      hip.rotation.z = Math.sin(beat) * this.amplitude;
      knee.rotation.z = -0.14 - 0.12 * Math.sin(beat - 1.2);
    });
  }
}

/**
 * La tête, dans son repère (`rendu3d/face.ts`) : visage vers +x, sommet
 * vers +y. `cap`, le bonnet d'une équipe ou de l'arbitre aquatique, avec
 * masque et tuba ; `null`, la tête nue de l'arbitre de bord. Les petites
 * pièces du visage ne portent pas d'ombre : quelques millimètres que la
 * carte d'ombre ne saurait pas dessiner.
 */
function buildHead(
  materials: Materials,
  cap: THREE.Material | null
): { head: THREE.Group; shape: THREE.Group } {
  const head = new THREE.Group();
  const mesh = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    parent: THREE.Object3D = head,
    shadow = false
  ) => {
    const part = new THREE.Mesh(geometry, material);
    part.castShadow = shadow;
    parent.add(part);
    return part;
  };
  const shape = new THREE.Group();
  shape.scale.set(...SKULL_SCALE);
  head.add(shape);
  mesh(materials.geo.head, materials.skin, shape, true);
  mesh(materials.geo.eyes, materials.eye);
  if (!cap) {
    mesh(materials.geo.hair, materials.hair, shape, true);
    mesh(materials.geo.nose, materials.skin);
    mesh(materials.geo.ears, materials.skin);
    mesh(materials.geo.brows, materials.hair);
    mesh(materials.geo.mouth, materials.lips);
    return { head, shape };
  }
  // Le bonnet de water-polo : la calotte, sa couture et son ourlet de la
  // couleur de l'autre équipe (de l'arbitre : blancs), les coques percées
  // et l'attache sous le menton.
  mesh(materials.geo.capShell, cap, shape, true);
  mesh(
    materials.geo.capTrim,
    cap === materials.capBlanc ? materials.capNoir : materials.capBlanc,
    shape
  );
  mesh(materials.geo.earGuards, cap, head, true);
  mesh(materials.geo.earHoles, materials.earHoles);
  mesh(materials.geo.mask, materials.mask);
  // La vitre après les yeux : transparente, elle se dessine par-dessus.
  mesh(materials.geo.lens, materials.lens).renderOrder = 1;
  mesh(materials.geo.snorkel, materials.snorkel, head, true);
  mesh(materials.geo.mouthguard, materials.mouthguard);
  mesh(materials.geo.lips, materials.lips);
  return { head, shape };
}

/** Un contour plat (`equipment.ts`) en volume, épaisseur centrée. */
function extrudeOutline(outline: Outline, depth: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(
    outline.map(([x, y]) => new THREE.Vector2(x, y))
  );
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.25,
    bevelSize: 0.004,
    bevelSegments: 1,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

type RigKind = 'blanc' | 'noir' | 'arbitre' | 'bord';

interface Materials {
  skin: THREE.Material;
  briefsBlanc: THREE.Material;
  briefsNoir: THREE.Material;
  capBlanc: THREE.Material;
  capNoir: THREE.Material;
  referee: THREE.Material;
  trousers: THREE.Material;
  fin: THREE.Material;
  stickBlanc: THREE.Material;
  stickNoir: THREE.Material;
  glove: THREE.Material;
  cuff: THREE.Material;
  snorkel: THREE.Material;
  mask: THREE.Material;
  mouthguard: THREE.Material;
  earHoles: THREE.Material;
  lens: THREE.Material;
  eye: THREE.Material;
  hair: THREE.Material;
  lips: THREE.Material;
  fov: THREE.Material;
  geo: BodyGeometries &
    FaceGeometries & {
      capNumber: THREE.BufferGeometry;
      fin: THREE.BufferGeometry;
      pocket: THREE.BufferGeometry;
      stick: THREE.BufferGeometry;
      glove: THREE.BufferGeometry;
      cuff: THREE.BufferGeometry;
      fov: THREE.BufferGeometry;
    };
}

const CAUSTICS_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * DES CAUSTIQUES : le réseau de lignes claires que la houle dessine sur le
 * fond. Un bruit cellulaire (Worley) dont les germes dérivent lentement ; la
 * lumière se concentre le long des frontières entre cellules, là où la
 * distance au germe le plus proche égale presque celle au second. Deux
 * échelles superposées cassent la régularité. Rien de physique : de quoi lire
 * le fond comme un fond d'eau, et non comme un plancher.
 */
const CAUSTICS_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec2 uSize;
  varying vec2 vUv;
  vec2 germ(vec2 cell) {
    vec2 h = vec2(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)));
    return fract(sin(h) * 43758.5453);
  }
  float edge(vec2 p, float t) {
    vec2 ip = floor(p);
    vec2 fp = fract(p);
    float d1 = 8.0;
    float d2 = 8.0;
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 g = vec2(float(x), float(y));
        vec2 o = 0.5 + 0.42 * sin(t + 6.2831 * germ(ip + g));
        float d = length(g + o - fp);
        if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
      }
    }
    return d2 - d1;
  }
  void main() {
    vec2 p = vUv * uSize * 0.75;
    float a = 1.0 - smoothstep(0.0, 0.13, edge(p, uTime * 0.6));
    float b = 1.0 - smoothstep(0.0, 0.09, edge(p * 1.7 + 7.3, uTime * 0.8));
    float intensity = (a * 0.65 + b * 0.35) * 0.3;
    gl_FragColor = vec4(vec3(0.88, 0.98, 1.0) * intensity, 1.0);
  }
`;

export class PoolScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(50, 1, 0.05, 250);
  private readonly controls: OrbitControls;
  private readonly clock = new THREE.Clock();
  private readonly raycaster = new THREE.Raycaster();
  private readonly materials: Materials;
  private readonly pool = new THREE.Group();
  private readonly tokens = new Map<string, Swimmer>();
  private readonly capNumbers = new Map<string, THREE.MeshStandardMaterial>();
  private readonly puck = new THREE.Group();
  private readonly selection: THREE.Mesh;
  private readonly refLine: THREE.Line;
  private readonly refLabel = new Label(OFFICIAL.label);
  private readonly floorClip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly underwaterFog = new THREE.FogExp2(COLORS.below, 0.05);
  private readonly aboveColor = new THREE.Color(COLORS.above);
  private readonly belowColor = new THREE.Color(COLORS.below);
  private water: THREE.Mesh | null = null;
  /** Les effets de rendu (ADR 0052) ; `null` en mode économie. */
  private readonly effects: {
    post: PostEffects;
    reflection: WaterReflection;
    environment: THREE.WebGLRenderTarget;
  } | null;
  /** Éteints par `pace` si l'appareil ne suit pas. */
  private effectsLive = false;
  private readonly paced = {
    warm: 0,
    elapsed: 0,
    frames: 0,
    done: false,
    /** L'onglet a été caché : l'image qui suit compte le temps passé caché. */
    skip: false,
  };
  private readonly onVisibility = () => {
    this.paced.skip = true;
  };
  private bubbles: { field: BubbleField; mesh: THREE.InstancedMesh } | null =
    null;
  private readonly bubbleMatrix = new THREE.Matrix4();
  private readonly lightDir = new THREE.Vector3(0, -1, 0);
  private readonly half = new THREE.Vector2();
  private caustics: THREE.ShaderMaterial | null = null;
  private pitch: Pitch | null = null;
  private input: SceneInput | null = null;
  private preset: CameraPreset = 'tribune';
  private transition: {
    fromPos: THREE.Vector3;
    fromTarget: THREE.Vector3;
    toPos: THREE.Vector3;
    toTarget: THREE.Vector3;
    t: number;
  } | null = null;
  private drag: {
    id: string;
    plane: THREE.Plane;
    offset: THREE.Vector3;
    /** Le jeton a bougé : le geste est annoncé. */
    moved?: boolean;
  } | null = null;
  private down: { x: number; y: number } | null = null;
  private time = 0;
  private hasSelection = false;
  private readonly overlays = new THREE.Group();
  private overlayKey = '';

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly callbacks: SceneCallbacks,
    private readonly options: SceneOptions
  ) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(
      options.eco ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = !options.eco;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.localClippingEnabled = true;

    // LES EFFETS (ADR 0052) : hors du mode économie, et si la carte sait
    // rendre dans des flottants — sinon la vue reste celle d'avant.
    // Ni en rendu logiciel (`capability.ts`) — sauf forcés, pour l'e2e.
    const forced = effectsForced();
    const capable =
      this.renderer.extensions.has('EXT_color_buffer_float') &&
      (forced || !isSoftwareRenderer(rendererName(this.renderer.getContext())));
    this.effects =
      !options.eco && capable
        ? {
            post: new PostEffects(this.renderer, LIGHT.shafts),
            reflection: new WaterReflection(),
            environment: natatoriumEnvironment(this.renderer, {
              walls: COLORS.above,
              water: POOL.surface3d,
              lamp: LIGHT.lamp,
            }),
          }
        : null;
    this.effectsLive = this.effects !== null;
    this.paced.done = forced;
    document.addEventListener('visibilitychange', this.onVisibility);
    if (this.effects) {
      this.scene.environment = this.effects.environment.texture;
      this.scene.environmentIntensity = 0.3;
    }

    // NOTRE ÉCOUTEUR AVANT CELUI D'OrbitControls : saisir un jeton doit
    // couper l'orbite avant qu'elle ne démarre.
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointercancel', this.onPointerUp);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = !options.reducedMotion;
    this.controls.minDistance = 1.5;
    this.controls.maxDistance = 70;
    this.controls.maxPolarAngle = Math.PI * 0.95;

    this.materials = this.createMaterials();

    const hemi = new THREE.HemisphereLight(LIGHT.sky, LIGHT.ground, 1.25);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(LIGHT.sun, 1.7);
    sun.position.set(-6, 22, 9);
    sun.castShadow = !options.eco;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);
    this.scene.add(sun.target);
    this.sun = sun;
    this.lightDir.copy(lightInWater(sun.position));

    // LES BULLES, en une instance (ADR 0052) : pas de mouvement à montrer
    // si l'utilisateur n'en veut pas.
    if (this.effects && !options.reducedMotion) {
      const field = new BubbleField(256);
      const mesh = new THREE.InstancedMesh(
        new THREE.SphereGeometry(1, 10, 8),
        new THREE.MeshStandardMaterial({
          color: POOL.bubble,
          emissive: POOL.surface3d,
          emissiveIntensity: 0.25,
          roughness: 0.05,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
        }),
        field.capacity
      );
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      const none = new THREE.Matrix4().makeScale(0, 0, 0);
      for (let i = 0; i < field.capacity; i++) mesh.setMatrixAt(i, none);
      this.scene.add(mesh);
      this.bubbles = { field, mesh };
    }

    this.scene.add(this.pool);
    this.scene.add(this.overlays);

    const puckBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.03, 24),
      new THREE.MeshStandardMaterial({
        color: COLORS.puck,
        roughness: 0.4,
        metalness: 0.3,
      })
    );
    puckBody.position.y = 0.015;
    puckBody.castShadow = true;
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.14, 0.22, 32),
      new THREE.MeshBasicMaterial({
        color: COLORS.puckHalo,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.02;
    this.puck.add(puckBody, halo);
    this.puck.userData.id = PUCK_ID;
    this.scene.add(this.puck);

    this.selection = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.035, 8, 48),
      new THREE.MeshBasicMaterial({ color: COLORS.accent })
    );
    this.selection.rotation.x = -Math.PI / 2;
    this.selection.visible = false;
    this.scene.add(this.selection);

    this.refLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(),
        new THREE.Vector3(),
      ]),
      new THREE.LineDashedMaterial({
        color: OFFICIAL.shirt,
        dashSize: 0.18,
        gapSize: 0.14,
      })
    );
    this.refLine.visible = false;
    this.scene.add(this.refLine);
    this.refLabel.sprite.visible = false;
    this.scene.add(this.refLabel.sprite);

    this.renderer.setAnimationLoop(this.loop);
  }

  private readonly sun: THREE.DirectionalLight;

  private createMaterials(): Materials {
    const standard = (color: THREE.ColorRepresentation, roughness = 0.6) =>
      new THREE.MeshStandardMaterial({ color, roughness });
    const fovGeometry = new THREE.ConeGeometry(
      Math.tan(FOV_HALF_ANGLE) * FOV_LENGTH,
      FOV_LENGTH,
      32,
      1,
      true
    );
    // Sommet à l'origine, ouverture vers −y : la rotation du nageur l'oriente.
    fovGeometry.translate(0, -FOV_LENGTH / 2, 0);
    const hex = (color: string) => new THREE.Color(color).getHex();
    return {
      skin: standard(hex(SKIN), 0.7),
      briefsBlanc: standard(hex(TEAM_GEAR.blanc.briefs), 0.5),
      briefsNoir: standard(hex(TEAM_GEAR.noir.briefs), 0.5),
      capBlanc: standard(hex(TEAM_GEAR.blanc.cap), 0.45),
      capNoir: standard(hex(TEAM_GEAR.noir.cap), 0.45),
      referee: standard(COLORS.referee),
      trousers: standard(COLORS.trousers),
      fin: new THREE.MeshStandardMaterial({
        color: hex(FIN_COLOR),
        roughness: 0.35,
        metalness: 0.3,
      }),
      stickBlanc: standard(hex(TEAM_GEAR.blanc.stick), 0.45),
      stickNoir: standard(hex(TEAM_GEAR.noir.stick), 0.45),
      glove: standard(hex(GLOVE.silicone), 0.5),
      cuff: standard(hex(GLOVE.cuff), 0.9),
      snorkel: standard(COLORS.snorkel, 0.4),
      // Le cadre et la jupe de silicone ; la vitre, à part, laisse voir les
      // yeux.
      mask: standard(hex(GEAR.maskSilicone), 0.5),
      mouthguard: standard(hex(GEAR.mouthguard), 0.35),
      earHoles: standard(hex(GEAR.earHoles), 0.8),
      lens: new THREE.MeshStandardMaterial({
        color: hex(FACE.lens),
        roughness: 0.05,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
      eye: new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.2,
      }),
      hair: standard(hex(FACE.hair), 0.8),
      lips: standard(hex(FACE.lips), 0.5),
      fov: new THREE.MeshBasicMaterial({
        color: SIGNAL.light,
        transparent: true,
        opacity: 0.13,
        depthWrite: false,
        side: THREE.DoubleSide,
        clippingPlanes: [this.floorClip],
      }),
      geo: {
        ...bodyGeometries(),
        ...faceGeometries({
          white: new THREE.Color(FACE.eyeWhite),
          iris: new THREE.Color(FACE.iris),
          pupil: new THREE.Color(FACE.pupil),
        }),
        capNumber: capNumberPatch(),
        fin: extrudeOutline(finOutline(FIN), 0.01),
        pocket: new THREE.BoxGeometry(0.2, 0.09, 0.11),
        stick: extrudeOutline(stickOutline(STICK), STICK.thickness),
        glove: new THREE.SphereGeometry(0.055, 12, 8),
        cuff: new THREE.TorusGeometry(0.05, 0.016, 6, 16),
        fov: fovGeometry,
      },
    };
  }

  /** Le bassin dépend des dimensions : il est reconstruit quand elles changent. */
  private buildPool(pitch: Pitch) {
    this.disposeObject(this.pool);
    this.pool.clear();
    const L = pitch.length + 2 * POOL_MARGIN;
    const W = pitch.width + 2 * POOL_MARGIN;
    const D = pitch.depth;

    // Le fond, peint du même tracé que le tableau 2D.
    const scale = 48;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(L * scale);
    canvas.height = Math.round(W * scale);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      drawPitchOnCanvas(ctx, pitch, scale, POOL_MARGIN, COLORS);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const pbr = this.effects !== null;
    const floorTiles = pbr ? tileTextures(FLOOR_TILES, [L, W]) : null;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(L, W),
      new THREE.MeshStandardMaterial(
        floorTiles
          ? {
              map: texture,
              normalMap: floorTiles.normalMap,
              normalScale: new THREE.Vector2(0.5, 0.5),
              roughnessMap: floorTiles.roughnessMap,
              roughness: 1,
              envMapIntensity: 0.4,
            }
          : { map: texture, roughness: 0.85 }
      )
    );
    // Le tracé tient lieu de couleur : celle du carrelage n'y sert pas.
    floorTiles?.map.dispose();
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.pool.add(floor);

    this.caustics = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSize: { value: new THREE.Vector2(L, W) },
      },
      vertexShader: CAUSTICS_VERTEX,
      fragmentShader: CAUSTICS_FRAGMENT,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const caustics = new THREE.Mesh(
      new THREE.PlaneGeometry(L, W),
      this.caustics
    );
    caustics.rotation.x = -Math.PI / 2;
    caustics.position.y = 0.005;
    this.pool.add(caustics);
    caustics.visible = !this.options.eco;

    // Les parois, un peu au-dessus de l'eau.
    const wallHeight = D + DECK_HEIGHT;
    const wallMaterial = new THREE.MeshStandardMaterial({
      color: COLORS.tile,
      roughness: 0.7,
      side: THREE.DoubleSide,
    });
    const walls: [number, number, number, number][] = [
      [L, 0, -W / 2, 0],
      [L, 0, W / 2, Math.PI],
      [W, -L / 2, 0, Math.PI / 2],
      [W, L / 2, 0, -Math.PI / 2],
    ];
    for (const [size, x, z, rotation] of walls) {
      const wall = new THREE.Mesh(
        new THREE.PlaneGeometry(size, wallHeight),
        pbr
          ? new THREE.MeshStandardMaterial({
              ...tileTextures(WALL_TILES, [size, wallHeight]),
              normalScale: new THREE.Vector2(0.8, 0.8),
              roughness: 1,
              side: THREE.DoubleSide,
            })
          : wallMaterial
      );
      wall.position.set(x, wallHeight / 2, z);
      wall.rotation.y = rotation;
      wall.receiveShadow = true;
      this.pool.add(wall);
    }

    // La plage autour du bassin.
    const outer = new THREE.Shape();
    outer.moveTo(-L / 2 - 12, -W / 2 - 10);
    outer.lineTo(L / 2 + 12, -W / 2 - 10);
    outer.lineTo(L / 2 + 12, W / 2 + 10);
    outer.lineTo(-L / 2 - 12, W / 2 + 10);
    outer.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-L / 2, -W / 2);
    hole.lineTo(-L / 2, W / 2);
    hole.lineTo(L / 2, W / 2);
    hole.lineTo(L / 2, -W / 2);
    hole.closePath();
    outer.holes.push(hole);
    // `ShapeGeometry` donne ses coordonnées de texture en mètres : une
    // demi-répétition par mètre, des dalles de 50 cm.
    const deck = new THREE.Mesh(
      new THREE.ShapeGeometry(outer),
      new THREE.MeshStandardMaterial(
        pbr
          ? {
              ...tileTextures(DECK_TILES, [0.5, 0.5]),
              normalScale: new THREE.Vector2(0.6, 0.6),
              roughness: 1,
            }
          : { color: COLORS.deck, roughness: 0.9 }
      )
    );
    deck.rotation.x = -Math.PI / 2;
    deck.position.y = wallHeight;
    deck.receiveShadow = true;
    this.pool.add(deck);

    /*
     * LES BUTS, À LA COTE DU RÈGLEMENT (`GOAL_TRAY`) : un bac d'acier posé au
     * fond, contre le mur de chaque ligne de but, la rampe tournée vers le
     * jeu. Son profil — rampe à 11 %, cuvette, paroi arrière — est extrudé
     * sur les 3 m où le but compte ; aux deux bouts, les pentes de côté
     * redescendent au fond. Une bande à la couleur de l'équipe court en haut
     * de la paroi : on voit qui défend quel but, de la tribune comme sous
     * l'eau. Les trois boîtes d'avant tenaient derrière la ligne de but.
     */
    // Peu métallique sans carte d'environnement à refléter : un acier à
    // 0,7 sort presque noir sous l'eau. Avec elle (ADR 0052), il brille.
    const metal = new THREE.MeshStandardMaterial({
      color: GOAL.steel,
      metalness: pbr ? 0.75 : 0.25,
      roughness: pbr ? 0.32 : 0.5,
      side: THREE.DoubleSide,
    });
    const t = 0.008; // l'épaisseur montrée : 2 mm ne se verraient pas
    const profile = new THREE.Shape();
    profile.moveTo(0, 0);
    profile.lineTo(GOAL_TRAY.depth, 0);
    profile.lineTo(GOAL_TRAY.trough, GOAL_TRAY.lip);
    profile.lineTo(GOAL_TRAY.trough, t);
    profile.lineTo(t, t);
    profile.lineTo(t, GOAL_TRAY.wall);
    profile.lineTo(0, GOAL_TRAY.wall);
    profile.closePath();
    const trayGeometry = new THREE.ExtrudeGeometry(profile, {
      depth: GOAL_TRAY.width,
      bevelEnabled: false,
    });
    trayGeometry.translate(0, 0, -GOAL_TRAY.width / 2);
    /** Une pente de côté : du haut de la paroi au fond, sur 18 cm. */
    const sideGeometry = new THREE.BufferGeometry();
    sideGeometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [
          // le dessus, de l'arête de la paroi au fond
          0,
          GOAL_TRAY.wall,
          0,
          GOAL_TRAY.depth,
          0,
          0,
          0,
          0,
          GOAL_TRAY.side,
          // le dos, contre le mur
          0,
          0,
          0,
          0,
          GOAL_TRAY.wall,
          0,
          0,
          0,
          GOAL_TRAY.side,
        ],
        3
      )
    );
    sideGeometry.computeVertexNormals();
    for (const [sign, team] of [
      [-1, 'blanc'],
      [1, 'noir'],
    ] as const) {
      const goal = new THREE.Group();
      const tray = new THREE.Mesh(trayGeometry, metal);
      const left = new THREE.Mesh(sideGeometry, metal);
      left.position.z = GOAL_TRAY.width / 2;
      const right = new THREE.Mesh(sideGeometry, metal);
      right.scale.z = -1;
      right.position.z = -GOAL_TRAY.width / 2;
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 0.03, GOAL_TRAY.width),
        new THREE.MeshStandardMaterial({
          color: TEAM[team].body,
          roughness: 0.5,
        })
      );
      band.position.set(0.012, GOAL_TRAY.wall, 0);
      for (const part of [tray, left, right, band]) {
        part.castShadow = true;
        part.receiveShadow = true;
        goal.add(part);
      }
      // Le profil part du mur vers le terrain (x croissants) : le but des
      // Noirs, au bout opposé, est le même bac tourné d'un demi-tour.
      goal.position.set((sign * pitch.length) / 2, 0, 0);
      if (sign > 0) goal.rotation.y = Math.PI;
      this.pool.add(goal);
    }

    // La surface de l'eau, que la houle déforme.
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(L, W, Math.round(L * 3), Math.round(W * 3)),
      new THREE.MeshStandardMaterial({
        color: POOL.surface3d,
        transparent: true,
        opacity: 0.32,
        roughness: 0.08,
        metalness: 0.1,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    if (this.effects) {
      this.effects.reflection.patch(
        water.material as THREE.MeshStandardMaterial
      );
    }
    water.rotation.x = -Math.PI / 2;
    water.position.y = D;
    water.renderOrder = 1;
    this.pool.add(water);
    this.water = water;

    const shadow = this.sun.shadow.camera;
    shadow.left = -L / 2 - 2;
    shadow.right = L / 2 + 2;
    shadow.top = W / 2 + 2;
    shadow.bottom = -W / 2 - 2;
    shadow.updateProjectionMatrix();

    this.pitch = pitch;
    this.setCamera(this.preset, false);
  }

  private presetView(preset: CameraPreset): {
    pos: THREE.Vector3;
    target: THREE.Vector3;
  } {
    const p = this.pitch!;
    switch (preset) {
      case 'dessus':
        return {
          pos: new THREE.Vector3(
            0,
            Math.max(p.length, p.width * 1.6) * 1.05,
            0.01
          ),
          target: new THREE.Vector3(0, 0, 0),
        };
      case 'immersion':
        return {
          pos: new THREE.Vector3(-p.length / 2 + 0.8, p.depth * 0.45, 0),
          target: new THREE.Vector3(0, p.depth * 0.3, 0),
        };
      case 'tribune':
      case 'suivi':
      default:
        return {
          pos: new THREE.Vector3(0, p.depth + 7, p.width / 2 + 11),
          target: new THREE.Vector3(0, p.depth * 0.3, 0),
        };
    }
  }

  setCamera(preset: CameraPreset, animate = true) {
    this.preset = preset;
    this.controls.enabled = preset !== 'suivi';
    if (!this.pitch || preset === 'suivi') return;
    const view = this.presetView(preset);
    if (!animate || this.options.reducedMotion) {
      this.camera.position.copy(view.pos);
      this.controls.target.copy(view.target);
      this.transition = null;
      this.controls.update();
      return;
    }
    this.transition = {
      fromPos: this.camera.position.clone(),
      fromTarget: this.controls.target.clone(),
      toPos: view.pos,
      toTarget: view.target,
      t: 0,
    };
  }

  private world(point: Point, y: number): THREE.Vector3 {
    const p = this.pitch!;
    return new THREE.Vector3(point.x - p.length / 2, y, point.y - p.width / 2);
  }

  private tokenY(id: string): number {
    const p = this.pitch!;
    if (id === PUCK_ID) return 0.02;
    const player = this.input?.frame.players.find(pl => pl.id === id);
    if (player) return lerp(UNDERWATER_Y, p.depth - 0.12, player.surfaceness);
    const referee = this.input?.frame.referees.find(r => r.id === id);
    // L'arbitre de bord a les pieds sur la plage.
    if (referee?.deck) return p.depth + DECK_HEIGHT;
    return p.depth - 0.12;
  }

  update(input: SceneInput) {
    const previous = this.input;
    this.input = input;
    const p = input.pitch;
    if (
      !this.pitch ||
      this.pitch.length !== p.length ||
      this.pitch.width !== p.width ||
      this.pitch.depth !== p.depth
    ) {
      this.buildPool(p);
    }

    const seen = new Set<string>();
    for (const player of input.frame.players) {
      seen.add(player.id);
      const swimmer = this.swimmer(player.id, player.team);
      swimmer.setHanded(player.leftHanded);
      swimmer.setNumber(
        this.materials.geo.capNumber,
        this.capNumberMaterial(player.team, player.number)
      );
      swimmer.root.position.copy(this.world(player, this.tokenY(player.id)));
      swimmer.root.rotation.y = -toRadians(player.angle);
      swimmer.pose(player.surfaceness);
      swimmer.label.sprite.visible = true;
      swimmer.label.set(input.labelOf(player));
    }
    for (const referee of input.frame.referees) {
      seen.add(referee.id);
      const swimmer = this.swimmer(
        referee.id,
        referee.deck ? 'bord' : 'arbitre'
      );
      swimmer.root.position.copy(this.world(referee, this.tokenY(referee.id)));
      swimmer.root.rotation.y = -toRadians(referee.angle);
      swimmer.pose(1);
      if (swimmer.fov) swimmer.fov.visible = input.display.fieldOfView;
      swimmer.label.set(input.labelOf(referee));
    }
    for (const [id, swimmer] of this.tokens) {
      if (!seen.has(id)) {
        this.scene.remove(swimmer.root);
        swimmer.label.dispose();
        this.tokens.delete(id);
      }
    }

    this.puck.position.copy(
      this.world(input.frame.puck, input.frame.puckHeight)
    );
    // Sans animation, l'image de la boucle ne tourne pas les têtes : elles
    // se posent ici, d'un coup, vers le palet.
    if (this.options.reducedMotion) {
      const puck = this.puck.visible ? this.puck.position : null;
      for (const swimmer of this.tokens.values()) swimmer.react(0, puck);
    }
    this.updateOverlays(input);

    const selected = input.selected;
    const target =
      selected === PUCK_ID
        ? this.puck
        : selected
          ? this.tokens.get(selected)?.root
          : undefined;
    this.hasSelection = Boolean(target);
    if (target) {
      this.selection.position.copy(target.position);
      const onDeck = this.input?.frame.referees.find(
        r => r.id === selected
      )?.deck;
      this.selection.position.y =
        selected === PUCK_ID
          ? 0.03
          : onDeck
            ? target.position.y + 0.02
            : target.position.y - 0.2;
      this.selection.scale.setScalar(selected === PUCK_ID ? 0.35 : 1);
    }

    const line = input.frame.refereeLine;
    this.refLine.visible = Boolean(line);
    this.refLabel.sprite.visible = Boolean(line);
    if (line) {
      const a = this.world(line[0], p.depth + 0.02);
      const b = this.world(line[1], p.depth + 0.02);
      this.refLine.geometry.setFromPoints([a, b]);
      this.refLine.computeLineDistances();
      this.refLabel.sprite.position.copy(a.clone().add(b).multiplyScalar(0.5));
      this.refLabel.sprite.position.y += 0.5;
      this.refLabel.set(
        input.distanceLabel(
          Math.hypot(line[0].x - line[1].x, line[0].y - line[1].y)
        )
      );
    }

    if (previous?.selected !== selected && this.preset === 'suivi') {
      this.transition = null;
    }
  }

  /**
   * LES FLÈCHES ET LES CHEMINS, au fond du bassin. Un déplacement est une
   * ligne sombre posée au fond, une passe une ligne rose au ras du fond, un
   * flick un arc qui monte à `FLICK_HEIGHT` et retombe. Reconstruits
   * seulement quand ils changent.
   */
  private updateOverlays(input: SceneInput) {
    const key = JSON.stringify([
      input.arrows,
      input.trails,
      input.zones,
      input.words,
    ]);
    if (key === this.overlayKey) return;
    this.overlayKey = key;
    this.disposeObject(this.overlays);
    this.overlays.clear();
    const material = (
      color: THREE.ColorRepresentation,
      dashed: boolean,
      opacity = 1
    ) =>
      dashed
        ? new THREE.LineDashedMaterial({
            color,
            dashSize: 0.25,
            gapSize: 0.15,
            transparent: opacity < 1,
            opacity,
          })
        : new THREE.LineBasicMaterial({
            color,
            transparent: opacity < 1,
            opacity,
          });
    const addLine = (
      points: THREE.Vector3[],
      mat: THREE.LineBasicMaterial | THREE.LineDashedMaterial
    ) => {
      const lineObject = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(points),
        mat
      );
      lineObject.computeLineDistances();
      this.overlays.add(lineObject);
    };
    const addTip = (
      end: THREE.Vector3,
      before: THREE.Vector3,
      color: THREE.ColorRepresentation
    ) => {
      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(0.12, 0.35, 12),
        new THREE.MeshBasicMaterial({ color })
      );
      tip.position.copy(end);
      const direction = end.clone().sub(before).normalize();
      tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
      this.overlays.add(tip);
    };
    for (const trail of input.trails) {
      const from = this.world(trail.from, 0.03);
      const to = this.world(trail.to, 0.03);
      // Une nage courbe se trace courbe, comme sur le tableau.
      const points = trail.control
        ? new THREE.QuadraticBezierCurve3(
            from,
            this.world(trail.control, 0.03),
            to
          ).getPoints(32)
        : [from, to];
      addLine(points, material(ARROW.move, true, 0.5));
    }
    for (const arrow of input.arrows) {
      if (arrow.kind === 'flick') {
        const from = this.world(arrow.from, 0.05);
        const to = this.world(arrow.to, 0.05);
        const mid = from.clone().add(to).multiplyScalar(0.5);
        mid.y = FLICK_HEIGHT * 2;
        const points = new THREE.QuadraticBezierCurve3(from, mid, to).getPoints(
          32
        );
        addLine(points, material(ARROW.flick, true));
        addTip(
          points[points.length - 1]!,
          points[points.length - 3]!,
          ARROW.flick
        );
        continue;
      }
      const y = arrow.kind === 'pass' ? 0.06 : 0.03;
      const from = this.world(arrow.from, y);
      const to = this.world(arrow.to, y);
      const color = arrow.kind === 'pass' ? ARROW.pass : ARROW.move;
      addLine([from, to], material(color, arrow.kind === 'move'));
      addTip(to, from, color);
    }
    // LES ZONES ET LES MOTS, posés sur le carrelage, sous les flèches : le
    // même violet et le même tireté que sur le tableau (ADR 0026).
    for (const zone of input.zones) {
      const centre = zoneCentre(zone);
      const shape = new THREE.Shape();
      const [rx, ry] = [zone.w / 2, zone.h / 2];
      if (zone.shape === 'ellipse') {
        shape.absellipse(0, 0, rx, ry, 0, Math.PI * 2, false, 0);
      } else {
        shape.moveTo(-rx, -ry);
        shape.lineTo(rx, -ry);
        shape.lineTo(rx, ry);
        shape.lineTo(-rx, ry);
        shape.closePath();
      }
      const fill = new THREE.Mesh(
        new THREE.ShapeGeometry(shape, 48),
        new THREE.MeshBasicMaterial({
          color: MARK.fill,
          transparent: true,
          opacity: MARK.fillOpacity,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      fill.rotation.x = -Math.PI / 2;
      fill.position.copy(this.world(centre, 0.012));
      this.overlays.add(fill);
      // La forme est symétrique : son contour se lit dans les deux sens.
      const outline = shape
        .getPoints(48)
        .map(p => this.world({ x: centre.x + p.x, y: centre.y + p.y }, 0.018));
      if (outline[0]) outline.push(outline[0].clone());
      addLine(outline, material(MARK.stroke, true));
      if (zone.label) this.floorText(zone.label, centre, 0.9);
    }
    for (const word of input.words) this.floorText(word.text, word, 1.12);
  }

  /**
   * UN TEXTE À PLAT AU FOND DU BASSIN (ADR 0026) : un mot, l'étiquette
   * d'une zone, cerné de blanc comme sur le tableau. `height` est la hauteur
   * du canevas, en mètres : les lettres en font les deux tiers, la taille
   * de leur texte sur le tableau. Le haut des lettres regarde le petit `y`
   * du terrain : il se lit depuis la tribune et de dessus, comme le tableau
   * couché. Hors du rendu des tons, qui le délavait.
   */
  private floorText(text: string, at: Point, height: number) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const px = 64;
    const font = `700 ${px}px system-ui, sans-serif`;
    ctx.font = font;
    canvas.width = Math.ceil(ctx.measureText(text).width + px / 2);
    canvas.height = Math.round(px * 1.5);
    // Redimensionner le canevas a remis son contexte à zéro.
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = px / 7;
    ctx.strokeStyle = SIGNAL.light;
    ctx.globalAlpha = 0.85;
    ctx.strokeText(text, canvas.width / 2, canvas.height / 2);
    ctx.globalAlpha = 1;
    ctx.fillStyle = MARK.ink;
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry((height * canvas.width) / canvas.height, height),
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      })
    );
    label.rotation.x = -Math.PI / 2;
    label.position.copy(this.world(at, 0.025));
    label.renderOrder = 2;
    this.overlays.add(label);
  }

  /**
   * LE NUMÉRO D'UN BONNET : les chiffres de la couleur de l'ourlet — bleus
   * sur le bonnet blanc, blancs sur le bleu —, sur fond transparent. Un
   * matériau par équipe et par numéro, gardé pour tous les nageurs.
   */
  private capNumberMaterial(
    team: Team,
    number: number
  ): THREE.MeshStandardMaterial {
    const key = `${team}:${number}`;
    let material = this.capNumbers.get(key);
    if (material) return material;
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.font = '800 124px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = TEAM_GEAR[team === 'blanc' ? 'noir' : 'blanc'].cap;
      ctx.fillText(String(number), 64, 88, 120);
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    material = new THREE.MeshStandardMaterial({
      map,
      transparent: true,
      depthWrite: false,
      roughness: 0.45,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.capNumbers.set(key, material);
    return material;
  }

  private swimmer(id: string, kind: RigKind): Swimmer {
    let swimmer = this.tokens.get(id);
    if (!swimmer) {
      swimmer = new Swimmer(id, kind, this.materials);
      this.tokens.set(id, swimmer);
      this.scene.add(swimmer.root);
    }
    return swimmer;
  }

  resize(width: number, height: number) {
    if (width === 0 || height === 0) return;
    this.renderer.setSize(width, height, false);
    const ratio = this.renderer.getPixelRatio();
    this.effects?.post.setSize(width * ratio, height * ratio);
    this.effects?.reflection.setSize(width * ratio, height * ratio);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  private pointer(event: PointerEvent): THREE.Vector2 {
    const rect = this.canvas.getBoundingClientRect();
    return new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    );
  }

  private pick(event: PointerEvent): string | null {
    this.raycaster.setFromCamera(this.pointer(event), this.camera);
    const roots = [...[...this.tokens.values()].map(s => s.root), this.puck];
    const hits = this.raycaster.intersectObjects(roots, true);
    for (const hit of hits) {
      let object: THREE.Object3D | null = hit.object;
      // Un cône de vision n'est pas une prise : on clique à travers.
      if (
        object instanceof THREE.Mesh &&
        object.material === this.materials.fov
      )
        continue;
      if (object instanceof THREE.Sprite) continue;
      while (object && object.userData.id === undefined) object = object.parent;
      if (object) return object.userData.id as string;
    }
    return null;
  }

  private readonly onPointerDown = (event: PointerEvent) => {
    if (!this.pitch) return;
    this.down = { x: event.clientX, y: event.clientY };
    const id = this.pick(event);
    if (!id) return;
    this.callbacks.onSelect(id);
    const y = this.tokenY(id);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y);
    const hit = new THREE.Vector3();
    this.raycaster.ray.intersectPlane(plane, hit);
    const origin =
      id === PUCK_ID ? this.puck.position : this.tokens.get(id)!.root.position;
    this.drag = { id, plane, offset: origin.clone().sub(hit) };
    this.controls.enabled = false;
    this.canvas.setPointerCapture(event.pointerId);
  };

  private readonly onPointerMove = (event: PointerEvent) => {
    if (!this.drag || !this.pitch) return;
    this.raycaster.setFromCamera(this.pointer(event), this.camera);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.drag.plane, hit)) return;
    hit.add(this.drag.offset);
    if (!this.drag.moved) {
      this.drag.moved = true;
      this.callbacks.onGestureStart?.();
    }
    this.callbacks.onMove(this.drag.id, {
      x: hit.x + this.pitch.length / 2,
      y: hit.z + this.pitch.width / 2,
    });
  };

  private readonly onPointerUp = (event: PointerEvent) => {
    const wasDragging = Boolean(this.drag);
    if (this.drag?.moved) this.callbacks.onGestureEnd?.();
    this.drag = null;
    this.controls.enabled = this.preset !== 'suivi';
    if (this.canvas.hasPointerCapture(event.pointerId)) {
      this.canvas.releasePointerCapture(event.pointerId);
    }
    // Un clic sur l'eau, sans glisser, désélectionne.
    if (!wasDragging && this.down) {
      const moved = Math.hypot(
        event.clientX - this.down.x,
        event.clientY - this.down.y
      );
      if (moved < 4) this.callbacks.onSelect(null);
    }
    this.down = null;
  };

  /** La caméra subjective : depuis les yeux du jeton sélectionné. */
  private follow() {
    const selected = this.input?.selected;
    const swimmer = selected ? this.tokens.get(selected) : undefined;
    if (!swimmer) {
      const view = this.presetView('tribune');
      this.camera.position.lerp(view.pos, 0.08);
      this.controls.target.lerp(view.target, 0.08);
      this.camera.lookAt(this.controls.target);
      return;
    }
    const root = swimmer.root;
    const forward = new THREE.Vector3(1, 0, 0).applyQuaternion(root.quaternion);
    const onDeck = this.input?.frame.referees.find(
      r => r.id === selected
    )?.deck;
    const eye = root.position
      .clone()
      .add(forward.clone().multiplyScalar(onDeck ? 0.15 : 0.7));
    eye.y += onDeck ? 1.62 : 0.12;
    const isReferee = selected!.startsWith('arbitre');
    // Debout sur la plage, l'arbitre de bord regarde le jeu d'en haut ; dans
    // l'eau, un arbitre regarde vers le fond, un joueur devant lui.
    const drop = onDeck ? -3.5 : isReferee ? -3.2 : -0.4;
    const look = eye
      .clone()
      .add(forward.multiplyScalar(onDeck ? 6 : 5))
      .add(new THREE.Vector3(0, drop, 0));
    const k = this.options.reducedMotion ? 1 : 0.15;
    this.camera.position.lerp(eye, k);
    this.controls.target.lerp(look, k);
    this.camera.lookAt(this.controls.target);
  }

  private readonly loop = () => {
    const raw = this.clock.getDelta();
    const dt = Math.min(raw, 0.1);
    if (!this.options.reducedMotion) this.time += dt;
    const p = this.pitch;
    if (!p) return;

    if (this.caustics) this.caustics.uniforms.uTime!.value = this.time;
    if (this.water && !this.options.reducedMotion && !this.options.eco) {
      const position = this.water.geometry.attributes
        .position as THREE.BufferAttribute;
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i);
        const y = position.getY(i);
        position.setZ(
          i,
          Math.sin(x * 1.2 + this.time * 1.3) * 0.035 +
            Math.sin(y * 1.7 - this.time * 0.9) * 0.025
        );
      }
      position.needsUpdate = true;
      this.water.geometry.computeVertexNormals();
    }
    if (!this.options.reducedMotion && this.input) {
      const puck = this.puck.visible ? this.puck.position : null;
      for (const swimmer of this.tokens.values()) swimmer.react(dt, puck);
      for (const player of this.input.frame.players) {
        this.tokens.get(player.id)?.pose(player.surfaceness);
      }
    }

    // En vue subjective, l'anneau du jeton suivi entrerait dans le champ.
    this.selection.visible = this.hasSelection && this.preset !== 'suivi';

    if (this.preset === 'suivi') {
      this.follow();
    } else if (this.transition) {
      const tr = this.transition;
      tr.t = Math.min(1, tr.t + dt / 0.7);
      const e = tr.t < 0.5 ? 2 * tr.t * tr.t : 1 - (-2 * tr.t + 2) ** 2 / 2;
      this.camera.position.lerpVectors(tr.fromPos, tr.toPos, e);
      this.controls.target.lerpVectors(tr.fromTarget, tr.toTarget, e);
      if (tr.t >= 1) this.transition = null;
      this.controls.update();
    } else {
      this.controls.update();
    }

    // Sous la surface, l'eau se referme : brouillard bleu et fond sombre.
    const underwater = this.camera.position.y < p.depth;
    this.scene.fog = underwater ? this.underwaterFog : null;
    this.scene.background = underwater ? this.belowColor : this.aboveColor;

    this.stepBubbles(dt);
    const effects = this.effects;
    if (effects && this.effectsLive) {
      effects.reflection.enabled = true;
      if (this.water) {
        effects.reflection.update(
          this.renderer,
          this.scene,
          this.camera,
          this.water,
          p.depth,
          [
            this.overlays,
            this.refLine,
            this.refLabel.sprite,
            this.selection,
            ...[...this.tokens.values()].map(s => s.label.sprite),
          ]
        );
      }
      this.half.set(p.length / 2 + POOL_MARGIN, p.width / 2 + POOL_MARGIN);
      effects.post.render(this.scene, this.camera, {
        look: blendLook(
          LOOK_ABOVE,
          LOOK_BELOW,
          underwaterness(this.camera.position.y, p.depth)
        ),
        surfaceY: p.depth,
        half: this.half,
        light: this.lightDir,
        time: this.time,
      });
      this.pace(raw);
    } else {
      if (effects) effects.reflection.enabled = false;
      this.renderer.render(this.scene, this.camera);
    }
  };

  /** Les bulles montent de chaque nageur resté au fond. */
  private stepBubbles(dt: number) {
    const bubbles = this.bubbles;
    const p = this.pitch;
    if (!bubbles || !p) return;
    const emitters: Emitter[] = [];
    for (const swimmer of this.tokens.values()) {
      const at = swimmer.root.position;
      emitters.push({ x: at.x, y: at.y + 0.12, z: at.z });
    }
    const { field, mesh } = bubbles;
    field.step(dt, emitters, p.depth, this.time);
    const m = this.bubbleMatrix;
    for (let i = 0; i < field.capacity; i++) {
      if (field.alive[i]) {
        const r = field.radius[i]!;
        m.makeScale(r, r * 0.85, r).setPosition(
          field.position[i * 3]!,
          field.position[i * 3 + 1]!,
          field.position[i * 3 + 2]!
        );
      } else {
        m.makeScale(0, 0, 0);
      }
      mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  /** Voir `PACE` : rien ne se compte quand l'onglet est caché. */
  private pace(raw: number) {
    const paced = this.paced;
    if (paced.done || document.visibilityState !== 'visible') return;
    if (paced.skip) {
      paced.skip = false;
      return;
    }
    if (paced.warm < PACE.warmup) {
      paced.warm += raw;
      return;
    }
    paced.elapsed += raw;
    paced.frames += 1;
    if (paced.elapsed >= PACE.window) {
      paced.done = true;
      if (paced.elapsed / paced.frames > PACE.slow) this.effectsLive = false;
    }
  }

  private disposeObject(root: THREE.Object3D) {
    root.traverse(object => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material)
          ? object.material
          : [object.material];
        for (const material of materials) {
          // Toutes ses textures : le carrelage en porte trois (ADR 0052).
          for (const value of Object.values(material)) {
            if (value instanceof THREE.Texture) value.dispose();
          }
          material.dispose();
        }
      }
    });
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerUp);
    this.controls.dispose();
    for (const swimmer of this.tokens.values()) swimmer.label.dispose();
    this.refLabel.dispose();
    for (const material of this.capNumbers.values()) {
      material.map?.dispose();
      material.dispose();
    }
    this.disposeObject(this.scene);
    Object.values(this.materials.geo).forEach(g => g.dispose());
    this.bubbles?.mesh.dispose();
    if (this.effects) {
      this.effects.post.dispose();
      this.effects.reflection.dispose();
      this.effects.environment.dispose();
    }
    this.renderer.dispose();
  }
}
