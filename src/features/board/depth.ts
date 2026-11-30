import type { Frame } from './frame.ts';
import {
  isSubstitute,
  TEAMS,
  visiblePlayers,
  type Tactic,
  type Team,
} from './model.ts';

/**
 * QUI EST AU FOND (ADR 0042). Au hockey subaquatique, c'est l'information
 * tactique première : qui remonte respirer laisse un trou au fond. Ce module
 * dit qui compte, et ce que ferait un geste de groupe ; le tableau, la barre
 * de sélection et l'onglet « Équipes » le lisent.
 *
 * Les REMPLAÇANTS ne comptent pas : hors du jeu, ils attendent dans leur
 * zone. Les ARBITRES non plus : ils n'ont pas de profondeur dans le modèle.
 * C'est la règle d'`apnea.ts` et de `carry.ts`, tenue de la même façon.
 */

/** Combien de joueurs de chaque équipe sont au fond, dans une image. */
export type BottomCount = Record<Team, number>;

/**
 * LE COMPTE DE CE QUI EST À L'ÉCRAN : les joueurs dans l'eau dont le jeton
 * est dessiné « au fond » (`surfaceness` sous la moitié, la bascule même du
 * tableau). À l'arrêt, c'est `apneaTable(tactic).bottom[step]` ; pendant la
 * lecture, le compteur change au moment où le jeton change d'aspect, au lieu
 * de garder le compte de l'étape de départ.
 */
export function bottomCount(frame: Frame): BottomCount {
  const count: BottomCount = { blanc: 0, noir: 0 };
  for (const player of frame.players) {
    if (!player.substitute && player.surfaceness < 0.5) count[player.team] += 1;
  }
  return count;
}

/** Les équipes qui ont au moins un joueur dans l'eau : leur pastille paraît. */
export function teamsInWater(tactic: Tactic): Team[] {
  const teams = new Set<Team>();
  for (const player of visiblePlayers(tactic)) {
    if (!isSubstitute(player)) teams.add(player.team);
  }
  return TEAMS.filter(team => teams.has(team));
}

/**
 * LES JOUEURS QU'UN GESTE DE GROUPE CONCERNE, parmi `ids` : affichés, dans
 * l'eau (ni remplaçant ni arbitre, ni le palet), et posés à l'étape.
 */
export function divers(
  tactic: Tactic,
  step: number,
  ids: readonly string[]
): string[] {
  const poses = tactic.steps[step]?.poses ?? {};
  const wanted = new Set(ids);
  return visiblePlayers(tactic)
    .filter(
      p =>
        wanted.has(p.id) &&
        !isSubstitute(p) &&
        poses[p.id]?.surface !== undefined
    )
    .map(p => p.id);
}

/** Les joueurs dans l'eau d'une équipe, ceux que « Toute l'équipe… » touche. */
export function teamDivers(tactic: Tactic, step: number, team: Team): string[] {
  return divers(
    tactic,
    step,
    visiblePlayers(tactic)
      .filter(p => p.team === team)
      .map(p => p.id)
  );
}

/**
 * CE QUE PROPOSE LE BOUTON DE GROUPE : « Plonger » dès qu'un joueur de la
 * sélection est en surface, « Remonter » s'ils sont tous au fond ; `null`
 * s'il n'y a personne à faire plonger (des arbitres, des remplaçants, le
 * palet seul).
 */
export function groupDepthAction(
  tactic: Tactic,
  step: number,
  ids: readonly string[]
): 'dive' | 'surface' | null {
  const players = divers(tactic, step, ids);
  if (players.length === 0) return null;
  const poses = tactic.steps[step]!.poses;
  return players.some(id => poses[id]!.surface !== false) ? 'dive' : 'surface';
}
