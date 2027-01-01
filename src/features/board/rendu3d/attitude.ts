/**
 * L'ATTITUDE DES NAGEURS : ce que leur corps dit du jeu.
 *
 * Un nageur qui file bat des jambes vite et large, un nageur arrêté se
 * contente de se maintenir ; celui qui plonge pique du nez, celui qui
 * remonte se redresse ; tous tournent la tête vers le palet, dans les
 * limites d'un cou. On lit ainsi qui part, qui descend et qui surveille
 * quoi, sans suivre les flèches.
 *
 * Rien ici ne vient du schéma : le nageur déduit son allure de ses
 * positions successives, image après image. Une lecture, un glisser ou un
 * retour en arrière l'animent tous de la même façon.
 */

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

/** Le temps de réponse : une allure ne change pas d'une image à l'autre. */
export const RESPONSE = 0.3;

/**
 * Au-delà, ce n'est plus une nage mais un saut : l'étape a changé d'un
 * coup, ou le schéma a été rechargé. Les meilleurs nagent à 2,5 m/s.
 */
export const TELEPORT_SPEED = 6;

/** La fraction du chemin vers la cible parcourue en `dt` secondes. */
export function approachFactor(dt: number, response = RESPONSE): number {
  return dt <= 0 ? 0 : 1 - Math.exp(-dt / response);
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** L'allure lissée d'un nageur : vitesse à plat et vitesse de montée. */
export class Motion {
  /** Vitesse horizontale, en m/s. */
  speed = 0;
  /** Vitesse verticale, en m/s : positive quand il remonte. */
  climb = 0;
  private last: Point3 | null = null;

  step(dt: number, at: Point3) {
    if (dt <= 0) return;
    const last = this.last;
    this.last = { x: at.x, y: at.y, z: at.z };
    if (!last) return;
    const horizontal = Math.hypot(at.x - last.x, at.z - last.z) / dt;
    const vertical = (at.y - last.y) / dt;
    if (Math.hypot(horizontal, vertical) > TELEPORT_SPEED) {
      this.speed = 0;
      this.climb = 0;
      return;
    }
    const k = approachFactor(dt);
    this.speed += (horizontal - this.speed) * k;
    this.climb += (vertical - this.climb) * k;
  }
}

/**
 * L'inclinaison du corps, en radians : positive tête en haut. La pente de
 * la trajectoire, mais un nageur arrêté qui descend pique quand même
 * (canard) : la vitesse à plat comptée est au moins 0,4 m/s.
 */
export const MAX_PITCH = 0.9;

export function bodyPitch(speed: number, climb: number): number {
  return clamp(Math.atan2(climb, Math.max(speed, 0.4)), -MAX_PITCH, MAX_PITCH);
}

/**
 * Ce qui dépasse du centre du nageur, mesuré sur le modèle : le bout de la
 * crosse, bras tendu sous l'eau, devant ; le bout des palmes derrière.
 * Incliné, il ne doit planter ni l'une ni les autres dans le fond.
 */
export const REACH = { front: 1.1, back: 1.8, clearance: 0.1 } as const;

/**
 * L'inclinaison bornée par la hauteur au-dessus du fond (`height`, en
 * mètres, du centre du nageur au carrelage) : au ras du fond, un nageur
 * arrivé d'un canard se remet à plat, et celui qui en part ne se redresse
 * qu'à mesure qu'il monte.
 */
export function limitPitch(pitch: number, height: number): number {
  const room = Math.max(0, height - REACH.clearance);
  const down = Math.asin(Math.min(1, room / REACH.front));
  const up = Math.asin(Math.min(1, room / REACH.back));
  return clamp(pitch, -down, up);
}

/** Le battement : 3 rad/s pour se maintenir, 12 à 2 m/s. */
export function kickRate(speed: number): number {
  return 3 + 4.5 * clamp(speed, 0, 2);
}

/** L'amplitude du battement à la hanche, en radians. */
export function kickAmplitude(speed: number): number {
  return 0.08 + 0.1 * clamp(speed / 1.5, 0, 1);
}

/** Jusqu'où tourne un cou : à gauche et à droite, vers le haut, le bas. */
export const NECK = { yaw: 0.8, up: 0.5, down: 0.6 } as const;

/**
 * Au-delà de cet angle (115°), la cible est derrière : le nageur ne la voit
 * plus, et sa tête revient peu à peu vers l'avant plutôt que de rester
 * tordue au bout du cou.
 */
export const BEHIND = 2;

/**
 * Les angles de la tête vers une cible, donnée dans le repère de la tête au
 * repos (visage vers +x, sommet vers +y). `yaw` positif tourne vers −z,
 * comme une rotation autour de y ; `pitch` positif lève le menton.
 */
export function lookAngles(target: Point3): { yaw: number; pitch: number } {
  const flat = Math.hypot(target.x, target.z);
  if (flat + Math.abs(target.y) < 1e-6) return { yaw: 0, pitch: 0 };
  const bearing = Math.atan2(-target.z, target.x);
  const away = Math.abs(bearing);
  // Plein arrière, la tête est droite ; entre 115° et 180°, elle y revient.
  const reach =
    away <= BEHIND
      ? NECK.yaw
      : (NECK.yaw * (Math.PI - away)) / (Math.PI - BEHIND);
  const behind = away > BEHIND ? (Math.PI - away) / (Math.PI - BEHIND) : 1;
  return {
    yaw: clamp(bearing, -reach, reach),
    pitch: clamp(Math.atan2(target.y, flat), -NECK.down, NECK.up) * behind,
  };
}
