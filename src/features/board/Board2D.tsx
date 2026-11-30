import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import {
  arcPath,
  GOAL_TRAY,
  pitchMarkings,
  sectorPath,
  type Marking,
} from './pitch.ts';
import {
  FIN_COLOR,
  finOutline,
  GLOVE,
  outlinePath,
  stickOutline,
  TEAM_GEAR,
} from './equipment.ts';
import { trackEvent } from '@mister-guiiug/dev-pwa-config/analytics';
import { Button } from '@mister-guiiug/dev-pwa-config/react/button';
import { TextField } from '@mister-guiiug/dev-pwa-config/react/field';
import {
  frameAt,
  pathsOf,
  swimsInto,
  type FramePlayer,
  type FrameReferee,
  type Swim,
} from './frame.ts';
import { PASS } from './carry.ts';
import { controlThrough, pathMiddle } from './curve.ts';
import { marksAt, zoneCentre, zoneFromCorners } from './marks.ts';
import {
  ARROW_KINDS,
  clampFor,
  clampToPool,
  distance,
  MARK_TEXT_MAX,
  POOL_MARGIN,
  PUCK_ID,
  ZONE_MIN,
  type Arrow,
  type ArrowKind,
  type Point,
  type Tactic,
  type Word,
  type Zone,
  type ZoneShape,
} from './model.ts';
import { FOV_APERTURE, FOV_RANGE } from './checks.ts';
import { useBoard, type PassOutcome } from './store.ts';
import { useBoardZoom } from './boardZoom.ts';
import { boardFrame, MARGIN } from './boardFrame.ts';
import {
  ARROW,
  DEPTH,
  GEAR,
  GOAL,
  MARK,
  OFFICIAL,
  POOL,
  PUCK,
  SIGNAL,
  TEAM,
} from '../../design/tokens.ts';
import { noteUsage } from '../../app/usage.ts';

/** Pas du clavier : un demi-mètre, un dixième avec Maj ; 15° par rotation. */
export const KEY_STEP = 0.5;
export const KEY_STEP_FINE = 0.1;
const KEY_ROTATE = 15;

export interface Board2DLabels {
  pitch: string;
  help: string;
  player: (p: FramePlayer) => string;
  referee: (r: FrameReferee) => string;
  puck: string;
  formatDistance: (metres: number) => string;
  /** Le bouton qui remet le tableau à plat après un zoom. */
  resetZoom?: string;
  /** L'info-bulle de la poignée qui courbe une nage. */
  curveHandle?: string;
  /** Le champ du mot à poser, et son bouton (outil « Mot », ADR 0026). */
  wordPrompt?: string;
  wordPlace?: string;
}

/**
 * CE QUE FAIT LE DOIGT SUR LE TERRAIN, hors de la sélection : tracer une
 * flèche, ombrer une zone, poser un mot (ADR 0026).
 */
export type BoardTool = ArrowKind | 'zone' | 'word';

const isArrowTool = (tool: BoardTool | null): tool is ArrowKind =>
  tool !== null && (ARROW_KINDS as readonly string[]).includes(tool);

/**
 * - `auto` : le terrain se dresse sous 640 px de large (l'impression).
 * - `fit` : le tableau remplit la boîte qui le contient, et se dresse quand
 *   elle est plus haute que large — l'espace de travail, qui lui donne la
 *   hauteur de l'écran.
 * - `landscape` : toujours en long (les vignettes de la bibliothèque).
 */
export type BoardOrientation = 'auto' | 'fit' | 'landscape';

interface Props {
  labels: Board2DLabels;
  /** Ouvre l'inspecteur du jeton (double-clic, Entrée). */
  onEdit?: (id: string) => void;
  /**
   * Un schéma à dessiner à la place du brouillon : une image, sans geste
   * (les vignettes de la bibliothèque).
   */
  tactic?: Tactic;
  orientation?: BoardOrientation;
  /** Une tête de lecture fixe : l'impression dessine chaque étape ainsi. */
  playhead?: number;
  /** `false` : une image, sans geste ni focus (l'impression). */
  interactive?: boolean;
  /** L'outil en cours, ou `null` pour déplacer les jetons. */
  tool?: BoardTool | null;
  /** La forme des zones que trace l'outil « Zone ». */
  zoneShape?: ZoneShape;
  /** Les joueurs à signaler (apnée au-delà du seuil). */
  warnings?: Set<string>;
  /**
   * `pawns` : des pions ronds et numérotés, lisibles au doigt (le mode
   * simple) ; `swimmers` : les nageurs détaillés (par défaut).
   */
  variant?: 'swimmers' | 'pawns';
  /**
   * Un jeton touché, AVANT la sélection : rendre `true` le consomme — le
   * mode « Passe à… » y désigne le receveur.
   */
  onPick?: (id: string) => boolean;
  /**
   * Une passe ou un flick tracé à l'outil a transmis le palet (ADR 0041) :
   * l'écran le dit.
   */
  onPass?: (pass: PassOutcome) => void;
  /** Le libellé du choix entre jetons superposés. */
  whichLabel?: string;
  /**
   * Le coin haut-gauche est pris par « Calques », posé sur la scène. Au
   * téléphone, terrain dressé, ce bouton recouvrait le coin du bassin et du
   * terrain (retour du 20/11/2026). Le terrain se range alors à droite : la
   * place libre de la scène se regroupe sous le bouton, sans rien coûter à
   * la taille du terrain. Couché, il reste centré : rangé en bas, il aurait
   * laissé une bande vide au-dessus de lui.
   */
  dockCorner?: boolean;
  /**
   * LE DOIGT DU GUIDE (ADR 0020, suivi du 21/11/2026) : un anneau autour du
   * jeton à toucher. Il ne prend aucun geste : on touche le jeton à travers.
   */
  highlight?: string;
  /**
   * L'ÉTAPE RACONTÉE (ADR 0030), pour un lecteur d'écran : le tableau se
   * parcourait jeton par jeton ; il se lit aussi d'une phrase.
   */
  description?: string;
  /**
   * LA PHASE EN TRAITS FORCÉE (ADR 0036) : toutes les nages, quoi que dise
   * l'affichage du schéma — la vue d'ensemble de la fiche imprimée.
   */
  overview?: boolean;
}

/**
 * Sous cette largeur, le terrain se dresse : 25 m sur 15 en paysage, sur un
 * téléphone tenu droit, ce sont des joueurs de vingt pixels.
 */
export const PORTRAIT_BELOW = 640;

function usePortrait(
  ref: React.RefObject<HTMLElement | null>,
  orientation: BoardOrientation
): boolean {
  const [portrait, setPortrait] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (orientation === 'landscape' || !el) return;
    // Pendant la mise en place (hauteurs mesurées, polices), on tranche au
    // seuil ; ensuite seulement, avec la marge.
    const settledAt = performance.now() + 1000;
    const decide = (width: number, height: number) => {
      if (width <= 0) return;
      // `fit` : la boîte a une hauteur à elle (l'espace de travail la fixe),
      // la lire ne boucle pas sur la taille du dessin.
      if (orientation !== 'fit') {
        setPortrait(width < PORTRAIT_BELOW);
        return;
      }
      /*
       * UNE MARGE AUTOUR DU SEUIL : dressé au-delà de 1,15, couché en deçà
       * de 1,05, et entre les deux on garde ce qu'on a. Sans elle, une
       * ligne d'état qui paraît au premier geste suffisait à faire tourner
       * le terrain sous le doigt, quand la boîte frôlait le seuil (CI de
       * mister-uwh-tactic#8, Pixel 7).
       */
      const ratio = height / width;
      if (performance.now() < settledAt) {
        setPortrait(ratio > 1.1);
        return;
      }
      setPortrait(was => (ratio > 1.15 ? true : ratio < 1.05 ? false : was));
    };
    /*
     * MESURÉ AVANT LA PREMIÈRE PEINTURE, puis suivi. Sans cette mesure, un
     * téléphone voyait le terrain en long une image, puis dressé : le
     * premier rappel de `ResizeObserver` arrive après la peinture — et
     * jamais dans un onglet resté en arrière-plan.
     */
    const box = el.getBoundingClientRect();
    decide(box.width, box.height);
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(entries => {
      const rect = entries[0]?.contentRect;
      if (rect) decide(rect.width, rect.height);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, orientation]);
  return orientation === 'landscape' ? false : portrait;
}

function MarkingShape({ marking }: { marking: Marking }) {
  const stroke = 'var(--uwh-line)';
  switch (marking.kind) {
    case 'rect':
      return (
        <rect
          x={marking.x}
          y={marking.y}
          width={marking.w}
          height={marking.h}
          fill="none"
          stroke={stroke}
          strokeWidth={marking.style === 'thin' ? 0.04 : 0.07}
        />
      );
    case 'arc':
      return (
        <path
          d={arcPath(
            marking.cx,
            marking.cy,
            marking.r,
            marking.start,
            marking.end
          )}
          fill="none"
          stroke={stroke}
          strokeWidth={marking.style === 'thin' ? 0.04 : 0.06}
          strokeDasharray={marking.style === 'dotted' ? '0.25 0.3' : undefined}
        />
      );
    case 'line':
      return (
        <line
          x1={marking.x1}
          y1={marking.y1}
          x2={marking.x2}
          y2={marking.y2}
          stroke={stroke}
          strokeWidth={0.04}
          strokeOpacity={0.6}
        />
      );
    case 'zone':
      return (
        <rect
          x={marking.x}
          y={marking.y}
          width={marking.w}
          height={marking.h}
          rx={0.15}
          fill={TEAM[marking.team].zone}
          fillOpacity={marking.team === 'blanc' ? 0.35 : 0.15}
          stroke={stroke}
          strokeWidth={0.04}
          strokeDasharray="0.2 0.15"
        />
      );
    case 'spot':
      return (
        <circle cx={marking.x} cy={marking.y} r={marking.r} fill={stroke} />
      );
    case 'goal':
      return <GoalTray marking={marking} />;
  }
}

/**
 * LE BUT VU DE DESSUS, à l'échelle du règlement (`GOAL_TRAY`) : contre le
 * mur, la paroi arrière à la couleur de l'équipe qui défend ; la cuvette,
 * sombre, où le palet doit entrer ; la rampe qui y monte depuis le terrain ;
 * les pentes de côté aux deux bouts ; et les deux limites des 3 m, entre
 * lesquelles le but compte. Zoomé, chaque partie se lit ; de loin, c'est un
 * bac d'acier au bord du terrain, plus un bloc blanc ou noir hors de lui.
 */
function GoalTray({
  marking,
}: {
  marking: Extract<Marking, { kind: 'goal' }>;
}) {
  const { x, team } = marking;
  const into = x === 0 ? 1 : -1;
  const mid = (marking.y1 + marking.y2) / 2;
  const half = GOAL_TRAY.width / 2;
  const at = (u: number) => x + into * u;
  const top = mid - half;
  const bottom = mid + half;
  const outer = GOAL_TRAY.total / 2;
  // Une pente de côté : du bout de la paroi au pied de la rampe, arrondie
  // comme sur le dessin du règlement.
  const side = (from: number, to: number) =>
    `M ${x} ${from} L ${x} ${to} Q ${at(GOAL_TRAY.depth)} ${to} ${at(
      GOAL_TRAY.depth
    )} ${from} Z`;
  const thin = 0.02;
  return (
    <g aria-hidden="true">
      <path
        d={side(top, mid - outer)}
        fill={GOAL.steel}
        stroke={GOAL.edge}
        strokeWidth={thin}
      />
      <path
        d={side(bottom, mid + outer)}
        fill={GOAL.steel}
        stroke={GOAL.edge}
        strokeWidth={thin}
      />
      <rect
        x={Math.min(at(GOAL_TRAY.trough), at(GOAL_TRAY.depth))}
        y={top}
        width={GOAL_TRAY.ramp}
        height={GOAL_TRAY.width}
        fill={GOAL.ramp}
        stroke={GOAL.edge}
        strokeWidth={thin}
      />
      <rect
        x={Math.min(x, at(GOAL_TRAY.trough))}
        y={top}
        width={GOAL_TRAY.trough}
        height={GOAL_TRAY.width}
        fill={GOAL.trough}
      />
      {/* Les limites des 3 m : le but compte entre elles. */}
      <line
        x1={x}
        y1={top}
        x2={at(GOAL_TRAY.depth)}
        y2={top}
        stroke={GOAL.edge}
        strokeWidth={0.03}
      />
      <line
        x1={x}
        y1={bottom}
        x2={at(GOAL_TRAY.depth)}
        y2={bottom}
        stroke={GOAL.edge}
        strokeWidth={0.03}
      />
      {/* La paroi arrière, contre le mur : la couleur de l'équipe, cernée
          pour se lire sur l'eau comme sur la plage. */}
      <line
        x1={x}
        y1={mid - outer}
        x2={x}
        y2={mid + outer}
        stroke={GOAL.edge}
        strokeWidth={0.11}
        strokeLinecap="round"
      />
      <line
        x1={x}
        y1={mid - outer + 0.04}
        x2={x}
        y2={mid + outer - 0.04}
        stroke={TEAM[team].body}
        strokeWidth={0.06}
        strokeLinecap="round"
      />
    </g>
  );
}

/** Les contours d'équipement, calculés une fois. */
const STICK_PATH = {
  right: outlinePath(stickOutline()),
  left: outlinePath(stickOutline(), -1),
};
const FIN_PATH = outlinePath(finOutline());
/** Le bout des jambes, où se chaussent les palmes. */
const FEET_X = -1.12;

/**
 * AU FOND OU EN SURFACE, D'UN COUP D'ŒIL (ADR 0042). L'accent va au fond,
 * là où le jeu se passe : le jeton y est plein, posé sur une ombre douce. En
 * surface, il s'éclaircit et une onde l'entoure — sauf le remplaçant, hors
 * du jeu, que rien ne signale. `surfaceness` va de 0 (au fond) à 1 (en
 * surface) : pendant un canard, l'ombre et l'onde se fondent l'une dans
 * l'autre au lieu de basculer d'un coup.
 */
const bodyOpacity = (surfaceness: number) =>
  surfaceness > 0 ? 1 - (1 - DEPTH.surfaceOpacity) * surfaceness : undefined;

/** Les crans de l'ombre, du plus large au plus serré : superposés, ils fondent. */
const SHADOW_STEPS = [1, 0.92, 0.84, 0.76, 0.68, 0.6] as const;

/**
 * L'OMBRE D'UN JOUEUR AU FOND : la lumière vient de la surface, l'ombre est
 * dessous, plus large que lui et fondue au bord. Des ellipses superposées
 * plutôt qu'un filtre ou un dégradé : ni identifiant à rendre unique, ni
 * flou à recalculer à chaque image de la vidéo (`stepImage.tsx`).
 */
function DepthShadow({
  cx = 0,
  rx,
  ry,
  opacity,
}: {
  cx?: number;
  rx: number;
  ry: number;
  opacity: number;
}) {
  return (
    <g
      data-depth-shadow=""
      fill={DEPTH.shadow}
      fillOpacity={DEPTH.shadowOpacity}
      opacity={opacity < 1 ? opacity : undefined}
      pointerEvents="none"
    >
      {SHADOW_STEPS.map(k => (
        <ellipse key={k} cx={cx} rx={rx * k} ry={ry * k} />
      ))}
    </g>
  );
}

/**
 * L'ONDE : deux ronds dans l'eau, le second plus pâle, comme autour d'une
 * tête qui vient de sortir. Le pion : le premier frôle le corps (0,62 m), le
 * second mord à peine sur ses voisins à l'engagement, à 1,6 m les uns des
 * autres. Le nageur : autour de ses bras écartés, sous l'anneau de la
 * sélection (1,15 m).
 */
const RIPPLE = {
  pawn: { radii: [0.76, 0.92], width: 0.06 },
  swimmer: { radii: [0.9, 1.05], width: 0.05 },
} as const;

function Ripple({
  radii,
  width,
  surfaceness,
}: {
  radii: readonly [number, number];
  width: number;
  surfaceness: number;
}) {
  const opacity = DEPTH.rippleOpacity * surfaceness;
  return (
    <g
      data-depth-ripple=""
      fill="none"
      stroke={DEPTH.ripple}
      strokeWidth={width}
      pointerEvents="none"
    >
      <circle r={radii[0]} strokeOpacity={opacity} />
      <circle r={radii[1]} strokeOpacity={opacity / 2} />
    </g>
  );
}

/**
 * LE PION DU MODE SIMPLE : un rond à la couleur de l'équipe, son numéro en
 * gros, une encoche pour la direction. Lisible au doigt sur un téléphone,
 * là où le nageur détaillé fait 20 px — le pion en fait 24.
 */
export function Pawn({ player }: { player: FramePlayer }) {
  const s = player.surfaceness;
  const colors = TEAM[player.team];
  return (
    <g>
      {s < 1 ? <DepthShadow rx={0.95} ry={0.95} opacity={1 - s} /> : null}
      {s > 0 && !player.substitute ? (
        <Ripple {...RIPPLE.pawn} surfaceness={s} />
      ) : null}
      <g data-depth-body="" opacity={bodyOpacity(s)}>
        <path d="M 0.58 -0.24 L 0.92 0 L 0.58 0.24 Z" fill={colors.outline} />
        <circle
          r={0.62}
          fill={colors.body}
          stroke={colors.outline}
          strokeWidth={0.07}
        />
      </g>
    </g>
  );
}

/**
 * UN NAGEUR VU DE DESSUS, tête vers les x croissants, origine au thorax.
 *
 * Le corps garde la teinte de l'équipe — c'est un tableau, on doit lire
 * blanc ou noir d'un coup d'œil —, mais l'équipement est le vrai : le bonnet
 * blanc, ou BLEU pour les Noirs, la crosse à crochet blanche ou noire, le
 * gant bleu ciel, les palmes noires de 50 cm (`equipment.ts`, que la 3D lit
 * aussi).
 *
 * Sous l'eau, il est allongé, bras tendus, la crosse devant lui, posé sur
 * son ombre ; en surface, bras écartés, éclairci, et une onde autour de lui.
 * La main de la crosse est la droite (côté `y` positif, vu de dessus) — la
 * gauche pour un gaucher, dont la crosse est le miroir.
 */
function Swimmer({ player }: { player: FramePlayer }) {
  const s = player.surfaceness;
  const surface = s >= 0.5;
  const gear = TEAM_GEAR[player.team];
  const colors = TEAM[player.team];
  const fill = colors.body;
  const stroke = colors.outline;
  const side = player.leftHanded ? -1 : 1;
  const stickArm = surface
    ? { x1: 0.22, y1: 0.17 * side, x2: 0.42, y2: 0.62 * side }
    : { x1: 0.22, y1: 0.16 * side, x2: 0.86, y2: 0.13 * side };
  const freeArm = surface
    ? { x1: 0.22, y1: -0.17 * side, x2: 0.42, y2: -0.62 * side }
    : { x1: 0.22, y1: -0.16 * side, x2: 0.7, y2: -0.2 * side };
  return (
    <g>
      {s < 1 ? (
        <DepthShadow cx={-0.32} rx={1.38} ry={0.44} opacity={1 - s} />
      ) : null}
      {s > 0 && !player.substitute ? (
        <Ripple {...RIPPLE.swimmer} surfaceness={s} />
      ) : null}
      <g data-depth-body="" opacity={bodyOpacity(s)}>
        {/* Les palmes, chaussées au bout des jambes. */}
        {[-0.12, 0.12].map(y => (
          <path
            key={y}
            d={FIN_PATH}
            transform={`translate(${FEET_X + 0.04} ${y})`}
            fill={FIN_COLOR}
            stroke={colors.finOutline}
            strokeWidth={0.02}
          />
        ))}
        <g
          fill={fill}
          stroke={stroke}
          strokeWidth={0.035}
          strokeLinejoin="round"
        >
          <rect x={FEET_X} y={-0.18} width={0.84} height={0.11} rx={0.05} />
          <rect x={FEET_X} y={0.07} width={0.84} height={0.11} rx={0.05} />
          <ellipse cx={0.03} cy={0} rx={0.36} ry={0.21} />
        </g>
        <g stroke={fill} strokeWidth={0.09} strokeLinecap="round">
          <line {...stickArm} />
          <line {...freeArm} />
        </g>
        <g stroke={stroke} strokeWidth={0.02} strokeLinecap="round" fill="none">
          <line {...stickArm} />
          <line {...freeArm} />
        </g>
        {/* La crosse, talon dans le gant, crochet vers l'intérieur, À LA
          COULEUR DE L'ÉQUIPE. Un liseré la détache de l'eau. */}
        <path
          d={side === 1 ? STICK_PATH.right : STICK_PATH.left}
          transform={`translate(${stickArm.x2 - 0.02} ${stickArm.y2})`}
          fill={gear.stick}
          stroke={stroke}
          strokeWidth={0.018}
          strokeLinejoin="round"
        />
        <ellipse
          cx={stickArm.x2}
          cy={stickArm.y2}
          rx={0.08}
          ry={0.055}
          fill={GLOVE.silicone}
          stroke={TEAM.blanc.outline}
          strokeWidth={0.015}
        />
        {/* La tête sous son bonnet de water-polo, protège-oreilles compris. */}
        <circle
          cx={0.5}
          cy={-0.13}
          r={0.05}
          fill={gear.cap}
          stroke={stroke}
          strokeWidth={0.015}
        />
        <circle
          cx={0.5}
          cy={0.13}
          r={0.05}
          fill={gear.cap}
          stroke={stroke}
          strokeWidth={0.015}
        />
        <circle
          cx={0.5}
          cy={0}
          r={0.14}
          fill={gear.cap}
          stroke={stroke}
          strokeWidth={0.035}
        />
        <rect
          x={0.56}
          y={-0.1}
          width={0.08}
          height={0.2}
          rx={0.03}
          fill={GEAR.mask}
        />
      </g>
    </g>
  );
}

/**
 * L'ARBITRE DE BORD, debout sur la plage : un carré, pour qu'on ne le
 * confonde pas avec les arbitres aquatiques, et un sifflet vers le terrain.
 */
function DeckRefereeShape({ selected }: { selected: boolean }) {
  return (
    <g>
      <circle cx={0.42} cy={0} r={0.09} fill={OFFICIAL.whistle} />
      <rect
        x={-0.32}
        y={-0.32}
        width={0.64}
        height={0.64}
        rx={0.12}
        fill={OFFICIAL.shirt}
        stroke={selected ? SIGNAL.light : OFFICIAL.outline}
        strokeWidth={0.05}
      />
    </g>
  );
}

function RefereeShape({ selected }: { selected: boolean }) {
  return (
    <g>
      <rect
        x={0.18}
        y={-0.24}
        width={0.3}
        height={0.48}
        rx={0.06}
        fill={OFFICIAL.whistle}
      />
      <circle
        r={0.38}
        fill={OFFICIAL.shirt}
        stroke={selected ? SIGNAL.light : OFFICIAL.outline}
        strokeWidth={0.05}
      />
    </g>
  );
}

/** Le nom, toujours droit à l'écran, même terrain dressé. */
export function UprightText({
  x,
  y,
  rotation,
  dy,
  children,
  size = 0.42,
  color = POOL.ink,
  weight = 600,
}: {
  x: number;
  y: number;
  rotation: number;
  dy: number;
  children: React.ReactNode;
  size?: number;
  color?: string;
  weight?: number;
}) {
  return (
    <g
      transform={`translate(${x} ${y}) rotate(${-rotation})`}
      pointerEvents="none"
    >
      <text
        y={dy}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={size}
        fontWeight={weight}
        fill={color}
        stroke={color === SIGNAL.light ? 'none' : SIGNAL.light}
        strokeOpacity={0.75}
        strokeWidth={0.1}
        paintOrder="stroke"
      >
        {children}
      </text>
    </g>
  );
}

/**
 * UNE ZONE DE L'ENTRAÎNEUR (ADR 0026) : un fond violet léger, un contour
 * tireté, l'étiquette au centre, toujours droite à l'écran.
 */
export function ZoneMark({ zone, rotation }: { zone: Zone; rotation: number }) {
  const centre = zoneCentre(zone);
  const paint = {
    fill: MARK.fill,
    fillOpacity: MARK.fillOpacity,
    stroke: MARK.stroke,
    strokeWidth: 0.07,
    strokeDasharray: '0.3 0.18',
  };
  return (
    <g data-zone={zone.shape}>
      {zone.shape === 'ellipse' ? (
        <ellipse
          cx={centre.x}
          cy={centre.y}
          rx={zone.w / 2}
          ry={zone.h / 2}
          {...paint}
        />
      ) : (
        <rect
          x={zone.x}
          y={zone.y}
          width={zone.w}
          height={zone.h}
          rx={0.2}
          {...paint}
        />
      )}
      {zone.label ? (
        <UprightText
          x={centre.x}
          y={centre.y}
          rotation={rotation}
          dy={0}
          size={0.6}
          color={MARK.ink}
          weight={700}
        >
          {zone.label}
        </UprightText>
      ) : null}
    </g>
  );
}

/** UN MOT POSÉ SUR LE TERRAIN (ADR 0026), droit à l'écran, cerné de blanc. */
export function WordMark({ word, rotation }: { word: Word; rotation: number }) {
  return (
    <g data-word="">
      <UprightText
        x={word.x}
        y={word.y}
        rotation={rotation}
        dy={0}
        size={0.75}
        color={MARK.ink}
        weight={700}
      >
        {word.text}
      </UprightText>
    </g>
  );
}

type Drag =
  | {
      kind: 'token';
      id: string;
      mode: 'move' | 'rotate';
      offset: Point;
      /** Où le doigt s'est posé, et s'il a bougé depuis. */
      start: Point;
      moved: boolean;
      /** En direct : le geste a été annoncé au magasin (ADR 0025). */
      recorded?: boolean;
      /** Les jetons sous le doigt, le plus proche d'abord. */
      candidates: string[];
    }
  | { kind: 'arrow'; from: Point; to: Point }
  | { kind: 'zone'; from: Point; to: Point }
  /** L'outil « Mot » : un toucher, sans glisser, ouvre la saisie. */
  | { kind: 'word'; start: Point; moved: boolean }
  | {
      kind: 'curve';
      id: string;
      /** Le départ et l'arrivée de la nage, qui ne bougent pas pendant le geste. */
      from: Point;
      to: Point;
      offset: Point;
      start: Point | null;
      moved: boolean;
    };

/**
 * LE RAYON OÙ UN TOUCHER ATTEINT UN JETON, en mètres : celui de sa zone de
 * focus. Un toucher qui en atteint plusieurs ne devine pas — il demande.
 * Une passe qui arrive dans la zone d'un joueur le désigne (ADR 0041).
 */
const HIT = { player: PASS.reach, referee: 0.75, puck: 0.55 } as const;
/** Au-delà, en mètres, le geste est un glisser et non un toucher. */
const TAP_SLOP = 0.25;
/**
 * Deux touchers de la poignée en moins de ce délai redressent la nage.
 * Comptés à la main : `dblclick` n'arrive pas au doigt sur tous les
 * téléphones.
 */
const DOUBLE_TAP_MS = 400;

/** Le tracé d'une flèche : droit pour un déplacement ou une passe, en arc pour un flick. */
function arrowPath(arrow: Arrow): string {
  const { from, to } = arrow;
  if (arrow.kind !== 'flick') return `M ${from.x} ${from.y} L ${to.x} ${to.y}`;
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2;
  const len = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  // L'arc se bombe sur le côté : vu de dessus, c'est la trace d'un palet qui vole.
  const bulge = Math.min(2, len * 0.25);
  const cx = mx - ((to.y - from.y) / len) * bulge;
  const cy = my + ((to.x - from.x) / len) * bulge;
  return `M ${from.x} ${from.y} Q ${cx} ${cy} ${to.x} ${to.y}`;
}

const ARROW_STYLE: Record<
  ArrowKind,
  { stroke: string; dash?: string; width: number }
> = {
  move: { stroke: ARROW.move, dash: '0.3 0.18', width: 0.08 },
  pass: { stroke: ARROW.pass, width: 0.09 },
  flick: { stroke: ARROW.flick, dash: '0.08 0.14', width: 0.1 },
};

const noop = () => {};

export function Board2D({
  labels,
  onEdit = noop,
  tactic: shown,
  orientation = 'auto',
  playhead: requestedPlayhead,
  interactive: requestedInteractive = true,
  tool = null,
  zoneShape = 'rect',
  warnings,
  variant = 'swimmers',
  onPick,
  onPass,
  whichLabel = '',
  dockCorner = false,
  highlight,
  description,
  overview = false,
}: Props) {
  const draft = useBoard(s => s.tactic);
  const tactic = shown ?? draft;
  // Un schéma passé en prop est une image : ni geste, ni lecture en cours.
  const interactive = shown ? false : requestedInteractive;
  const fixedPlayhead = shown ? (requestedPlayhead ?? 0) : requestedPlayhead;
  const livePlayhead = useBoard(s => s.playhead);
  const playing = useBoard(s => s.playing);
  const stepIndex = useBoard(s => s.step);
  const selected = useBoard(s => s.selected);
  const extra = useBoard(s => s.extra);
  const select = useBoard(s => s.select);
  const move = useBoard(s => s.move);
  const rotate = useBoard(s => s.rotate);
  const recordGestureStart = useBoard(s => s.recordGestureStart);
  const recordGestureEnd = useBoard(s => s.recordGestureEnd);
  const setSurface = useBoard(s => s.setSurface);
  const addArrow = useBoard(s => s.addArrow);
  const addZone = useBoard(s => s.addZone);
  const addWord = useBoard(s => s.addWord);
  const setCurve = useBoard(s => s.setCurve);
  const playhead = fixedPlayhead ?? livePlayhead;
  const uid = useId().replace(/:/g, '');
  const helpId = `board-help-${uid}`;
  const describedId = `board-description-${uid}`;

  const wrapper = useRef<HTMLDivElement>(null);
  const inner = useRef<SVGGElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  /** Le dernier toucher de la poignée, pour le double-toucher. */
  const lastTap = useRef<{ id: string; at: number } | null>(null);
  const [choice, setChoice] = useState<{
    ids: string[];
    x: number;
    y: number;
  } | null>(null);
  const choiceRef = useRef<HTMLDivElement>(null);
  // Le choix se referme d'un toucher au-dehors ou d'Échap ; il prend le
  // focus pour qu'un clavier y entre aussi.
  useEffect(() => {
    if (!choice) return;
    choiceRef.current?.querySelector('button')?.focus({ preventScroll: true });
    // Un choix refermé sans rien choisir est un geste abandonné : la mesure
    // dit s'il revient souvent.
    const drop = () => {
      setChoice(null);
      trackEvent('choix_jeton', { issue: 'abandonne' });
    };
    const outside = (event: globalThis.PointerEvent) => {
      if (!choiceRef.current?.contains(event.target as Node)) drop();
    };
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') drop();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [choice]);
  const [preview, setPreview] = useState<{ from: Point; to: Point } | null>(
    null
  );
  /*
   * LE MOT EN SAISIE (ADR 0026) : où il se posera, en mètres, et où s'ouvre
   * le champ, en pixels du tableau. Il se referme comme le choix entre
   * jetons : Échap, ou un toucher au-dehors.
   */
  const [wordAt, setWordAt] = useState<{
    point: Point;
    x: number;
    y: number;
  } | null>(null);
  const [wordText, setWordText] = useState('');
  const wordRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!wordAt) return;
    wordRef.current?.querySelector('input')?.focus({ preventScroll: true });
    const outside = (event: globalThis.PointerEvent) => {
      if (!wordRef.current?.contains(event.target as Node)) setWordAt(null);
    };
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') setWordAt(null);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [wordAt]);
  const portrait = usePortrait(wrapper, orientation);
  const rotation = portrait ? 90 : 0;

  const { pitch } = tactic;
  const frame = useMemo(() => frameAt(tactic, playhead), [tactic, playhead]);
  const markings = useMemo(() => pitchMarkings(pitch), [pitch]);
  const shownStep = Math.min(Math.floor(playhead), tactic.steps.length - 1);
  const arrows = tactic.steps[shownStep]?.arrows ?? [];
  // Les zones et les mots de l'étape affichée, comme les flèches (ADR 0026).
  const marks = useMemo(() => marksAt(tactic, playhead), [tactic, playhead]);
  /*
   * LE FANTÔME DE L'ÉTAPE PRÉCÉDENTE : où était chacun, et le chemin
   * parcouru. C'est ce qu'on veut lire quand on explique une phase — qui a
   * bougé, de combien — et ce qu'un tableau de positions ne dit pas.
   */
  /*
   * LES NAGES DE TOUTE LA PHASE (ADR 0036) : celle du joueur suivi, en trait
   * plein et numérotée, les autres estompés ; ou toutes, en traits fins,
   * quand l'affichage le demande (« Calques ») ou que la fiche l'impose.
   */
  const followedId = useBoard(s => s.followed);
  const following = shown ? null : followedId;
  const allPaths = overview || tactic.display.paths === true;
  const paths = useMemo(
    () =>
      following
        ? pathsOf(tactic, [following])
        : allPaths
          ? pathsOf(tactic)
          : [],
    [tactic, following, allPaths]
  );

  const ghosts = useMemo(() => {
    if (!tactic.display.ghosts || playing || fixedPlayhead !== undefined) {
      return [];
    }
    return swimsInto(tactic, stepIndex);
  }, [tactic, playing, fixedPlayhead, stepIndex]);

  const group = selected && !shown ? [selected, ...extra] : [];
  const isSelected = (id: string) => group.includes(id);
  /*
   * LA POIGNÉE QUI COURBE UNE NAGE : au milieu du chemin du joueur
   * sélectionné, s'il a bougé depuis l'étape précédente — là où il passe à
   * mi-lecture (`curve.ts`). Pas pendant un tracé de flèche.
   */
  const curving =
    interactive && !tool && selected && extra.length === 0
      ? ghosts.find(g => g.now.id === selected)
      : undefined;
  const curveHandle = curving
    ? pathMiddle(curving.was, curving.now, curving.control)
    : null;

  const highlightAt = highlight
    ? (frame.players.find(p => p.id === highlight) ??
      frame.referees.find(r => r.id === highlight) ??
      (highlight === PUCK_ID ? frame.puck : undefined))
    : undefined;

  const view = boardFrame(pitch, portrait);
  const viewW = view.w;
  const viewH = view.h;
  const zoom = useBoardZoom(
    svgRef,
    { x: -MARGIN, y: -MARGIN, w: viewW, h: viewH },
    interactive,
    `${portrait}-${viewW}-${viewH}`
  );
  // Dressé, le but des Blancs est en haut (`boardFrame.ts`).
  const transform = view.transform;

  const positionOf = (id: string): (Point & { angle: number }) | null => {
    if (id === PUCK_ID) return { ...frame.puck, angle: 0 };
    return (
      frame.players.find(p => p.id === id) ??
      frame.referees.find(r => r.id === id) ??
      null
    );
  };

  /** Le point du terrain sous le pointeur, en mètres. */
  const toPitch = (event: PointerEvent): Point | null => {
    const ctm = inner.current?.getScreenCTM?.();
    if (!ctm) return null;
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(
      ctm.inverse()
    );
    return { x: p.x, y: p.y };
  };

  /** La capture va toujours au SVG entier : il reçoit la suite du geste. */
  const capture = (event: PointerEvent) =>
    (event.currentTarget as Element)
      .closest('svg')
      ?.setPointerCapture?.(event.pointerId);

  /**
   * UN OUTIL EN MAIN : un glisser trace une flèche (d'un jeton ou d'un
   * point) ou ombre une zone ; un toucher pose un mot.
   */
  const startDraw = (event: PointerEvent, from: Point) => {
    event.stopPropagation();
    event.preventDefault();
    setChoice(null);
    if (tool === 'word') {
      drag.current = { kind: 'word', start: from, moved: false };
    } else {
      // Une passe ou un flick parti près du palet s'y accroche dès le
      // premier point (ADR 0041) : le trait qui suit le doigt le montre.
      const start =
        (tool === 'pass' || tool === 'flick') &&
        distance(from, frame.puck) < PASS.snap
          ? { x: frame.puck.x, y: frame.puck.y }
          : from;
      drag.current = {
        kind: tool === 'zone' ? 'zone' : 'arrow',
        from: start,
        to: start,
      };
      setPreview({ from: start, to: start });
    }
    capture(event);
  };

  const startDrag = (
    event: PointerEvent,
    id: string,
    mode: 'move' | 'rotate'
  ) => {
    const at = toPitch(event);
    if (tool && mode === 'move') {
      // Une flèche part du jeton ; une zone ou un mot, du point touché.
      const from = isArrowTool(tool) ? positionOf(id) : at;
      if (from) startDraw(event, from);
      return;
    }
    event.stopPropagation();
    event.preventDefault();
    setChoice(null);
    if (mode === 'move' && onPick?.(id)) return;
    // Maj, Ctrl ou Cmd : on compose une sélection au lieu de la remplacer.
    const additive = event.shiftKey || event.ctrlKey || event.metaKey;
    select(id, additive);
    const current = positionOf(id);
    if (!at || !current || additive) return;
    drag.current = {
      kind: 'token',
      id,
      mode,
      offset: { x: current.x - at.x, y: current.y - at.y },
      start: at,
      moved: false,
      candidates: mode === 'move' ? tokensAt(at) : [id],
    };
    capture(event);
  };

  /**
   * LA POIGNÉE SAISIE : glisser courbe la nage, le milieu du chemin suit le
   * doigt ; deux touchers la redressent.
   */
  const startCurve = (event: PointerEvent, swim: Swim) => {
    event.stopPropagation();
    event.preventDefault();
    setChoice(null);
    const id = swim.now.id;
    const tap = lastTap.current;
    lastTap.current = null;
    if (tap && tap.id === id && Date.now() - tap.at < DOUBLE_TAP_MS) {
      setCurve(id, null);
      return;
    }
    const at = toPitch(event);
    const middle = pathMiddle(swim.was, swim.now, swim.control);
    drag.current = {
      kind: 'curve',
      id,
      from: { x: swim.was.x, y: swim.was.y },
      to: { x: swim.now.x, y: swim.now.y },
      offset: at ? { x: middle.x - at.x, y: middle.y - at.y } : { x: 0, y: 0 },
      start: at,
      moved: false,
    };
    capture(event);
  };

  /** Le nom court d'un jeton, pour le choix : « Blanc 3 », « Arbitre 1 ». */
  const shortLabel = (id: string) => {
    const player = frame.players.find(p => p.id === id);
    if (player) return labels.player(player).split(',')[0]!;
    const referee = frame.referees.find(r => r.id === id);
    if (referee) return labels.referee(referee).split(',')[0]!;
    return labels.puck.split(',')[0]!;
  };

  /** Les jetons qu'un toucher en ce point atteint, le plus proche d'abord. */
  const tokensAt = (at: Point): string[] =>
    [
      ...frame.players.map(p => ({ id: p.id, r: HIT.player, p })),
      ...frame.referees.map(r => ({ id: r.id, r: HIT.referee, p: r })),
      { id: PUCK_ID, r: HIT.puck, p: frame.puck },
    ]
      .map(t => ({ id: t.id, gap: distance(t.p, at), r: t.r }))
      .filter(t => t.gap <= t.r)
      .sort((a, b) => a.gap - b.gap)
      .map(t => t.id);

  const onBackgroundDown = (event: PointerEvent<SVGSVGElement>) => {
    if (tool) {
      const at = toPitch(event);
      if (at) startDraw(event, at);
      return;
    }
    // Grossi, le fond du bassin se fait glisser ; un toucher sans mouvement
    // désélectionne toujours, à la fin du geste.
    if (zoom.zoomed && zoom.startPan(event)) {
      capture(event);
      return;
    }
    select(null);
  };

  /** Le second doigt annule ce que le premier avait commencé. */
  const onPinchStart = (event: PointerEvent<SVGSVGElement>) => {
    if (zoom.capture.onPointerDownCapture(event)) {
      const d = drag.current;
      if (d?.kind === 'token' && d.recorded) recordGestureEnd();
      drag.current = null;
      setPreview(null);
    }
  };

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    if (zoom.panning()) {
      zoom.move(event);
      return;
    }
    const d = drag.current;
    if (!d) return;
    const at = toPitch(event);
    if (!at) return;
    if (d.kind === 'arrow' || d.kind === 'zone') {
      d.to = at;
      setPreview({ from: d.from, to: at });
      return;
    }
    if (d.kind === 'word') {
      if (distance(at, d.start) >= TAP_SLOP) d.moved = true;
      return;
    }
    if (d.kind === 'curve') {
      if (!d.start || (!d.moved && distance(at, d.start) < TAP_SLOP)) return;
      d.moved = true;
      // Le milieu du chemin reste dans le bassin, où nage le joueur.
      const middle = clampFor(
        d.id,
        { x: at.x + d.offset.x, y: at.y + d.offset.y },
        pitch
      );
      setCurve(d.id, controlThrough(d.from, d.to, middle));
      noteUsage('curve');
      return;
    }
    if (d.mode === 'move') {
      // Un toucher qui tremble n'est pas un glisser : le jeton ne bouge
      // qu'au-delà de quelques centimètres, et le choix reste possible.
      if (!d.moved && distance(at, d.start) < TAP_SLOP) return;
      d.moved = true;
      // En direct, le premier vrai mouvement ouvre l'étape, s'il le faut :
      // un simple toucher n'en crée jamais.
      if (!d.recorded) {
        d.recorded = true;
        recordGestureStart();
      }
      move(d.id, { x: at.x + d.offset.x, y: at.y + d.offset.y });
    } else {
      const current = positionOf(d.id);
      if (!current) return;
      if (!d.recorded) {
        d.recorded = true;
        recordGestureStart();
      }
      rotate(
        d.id,
        (Math.atan2(at.y - current.y, at.x - current.x) * 180) / Math.PI
      );
    }
  };

  const endDrag = (event: PointerEvent<SVGSVGElement>) => {
    const pan = zoom.end();
    if (pan) {
      event.currentTarget.releasePointerCapture?.(event.pointerId);
      if (pan.tap) select(null);
      return;
    }
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    if (d.kind === 'arrow') {
      setPreview(null);
      // Un simple clic ne fait pas une flèche. Une passe arrivée sur un
      // joueur lui transmet le palet : le magasin en décide (ADR 0041).
      if (isArrowTool(tool) && distance(d.from, d.to) > 0.5) {
        const pass = addArrow({ kind: tool, from: d.from, to: d.to });
        if (pass) onPass?.(pass);
      }
      return;
    }
    if (d.kind === 'zone') {
      setPreview(null);
      // Un clic, un trait : pas une zone.
      const zone = zoneFromCorners(zoneShape, d.from, d.to, pitch);
      if (zone.w >= ZONE_MIN && zone.h >= ZONE_MIN) {
        addZone(zone);
        noteUsage('zone');
      }
      return;
    }
    if (d.kind === 'word') {
      const box = wrapper.current?.getBoundingClientRect();
      if (d.moved || !box) return;
      setWordText('');
      setWordAt({
        point: clampToPool(d.start, pitch),
        x: event.clientX - box.left,
        y: event.clientY - box.top,
      });
      return;
    }
    if (d.kind === 'curve') {
      if (!d.moved) lastTap.current = { id: d.id, at: Date.now() };
      return;
    }
    if (d.recorded) recordGestureEnd();
    // UN TOUCHER SUR PLUSIEURS JETONS DEMANDE LEQUEL, au lieu de deviner :
    // le long d'un mur, les joueurs se touchent presque.
    if (!d.moved && d.candidates.length > 1) {
      const box = wrapper.current?.getBoundingClientRect();
      if (box) {
        setChoice({
          ids: d.candidates,
          x: event.clientX - box.left,
          y: event.clientY - box.top,
        });
        trackEvent('choix_jeton', {
          issue: 'propose',
          jetons: d.candidates.length,
        });
      }
    }
  };

  const onTokenKey = (event: KeyboardEvent, id: string) => {
    // Le zoom au clavier, pour qui ne peut pas pincer : + et −, 0 pour le
    // bassin entier. Depuis n'importe quel jeton, qui a le focus du tableau.
    if (['+', '=', '-', '0'].includes(event.key) && !event.ctrlKey) {
      event.preventDefault();
      if (event.key === '0') zoom.reset();
      else zoom.zoomBy(event.key === '-' ? 1 / 1.5 : 1.5);
      return;
    }
    const current = positionOf(id);
    if (!current) return;
    const step = event.shiftKey ? KEY_STEP_FINE : KEY_STEP;
    // Les flèches suivent l'écran : terrain dressé, « droite » descend le long.
    const screen: Record<string, Point> = {
      ArrowRight: { x: step, y: 0 },
      ArrowLeft: { x: -step, y: 0 },
      ArrowDown: { x: 0, y: step },
      ArrowUp: { x: 0, y: -step },
    };
    const delta = screen[event.key];
    if (delta) {
      event.preventDefault();
      const d = portrait ? { x: delta.y, y: -delta.x } : delta;
      move(id, { x: current.x + d.x, y: current.y + d.y });
      return;
    }
    if (id === PUCK_ID) return;
    if (event.key === '[' || event.key === 'q') {
      event.preventDefault();
      rotate(id, current.angle - KEY_ROTATE);
    } else if (event.key === ']' || event.key === 'e') {
      event.preventDefault();
      rotate(id, current.angle + KEY_ROTATE);
    } else if (event.key === 's') {
      const player = frame.players.find(p => p.id === id);
      if (player) {
        event.preventDefault();
        setSurface(id, player.surfaceness < 0.5);
      }
    } else if (event.key === 'Enter') {
      event.preventDefault();
      onEdit(id);
    } else if (event.key === 'Escape') {
      select(null);
    }
  };

  const tokenProps = (id: string, label: string) =>
    interactive
      ? {
          role: 'button' as const,
          tabIndex: 0,
          'aria-label': label,
          'aria-pressed': isSelected(id),
          'aria-describedby': helpId,
          className: 'uwh-token',
          'data-token': id,
          onPointerDown: (e: PointerEvent) => startDrag(e, id, 'move'),
          onDoubleClick: () => onEdit(id),
          onFocus: () => {
            if (!isSelected(id)) select(id);
          },
          onKeyDown: (e: KeyboardEvent) => onTokenKey(e, id),
        }
      : { 'data-token': id, 'aria-label': label, role: 'img' as const };

  const rotateHandle = (id: string) =>
    interactive && selected === id && extra.length === 0 ? (
      <g
        className="uwh-handle"
        onPointerDown={e => startDrag(e, id, 'rotate')}
        aria-hidden="true"
      >
        <line
          x1={1.15}
          y1={0}
          x2={1.5}
          y2={0}
          stroke="var(--uwh-accent)"
          strokeWidth={0.06}
        />
        <circle
          cx={1.72}
          cy={0}
          r={0.24}
          fill="var(--uwh-accent)"
          stroke={SIGNAL.light}
          strokeWidth={0.05}
        />
      </g>
    ) : null;

  const line = frame.refereeLine;
  const marker = (kind: ArrowKind) => `url(#tip-${kind}-${uid})`;

  return (
    <div
      ref={wrapper}
      className={`uwh-board${orientation === 'fit' ? ' uwh-board--fit' : ''}`}
    >
      {interactive ? (
        <p id={helpId} className="sr-only">
          {labels.help}
        </p>
      ) : null}
      {description ? (
        <p id={describedId} className="sr-only">
          {description}
        </p>
      ) : null}
      <svg
        ref={svgRef}
        role={interactive ? 'group' : 'img'}
        aria-label={labels.pitch}
        aria-describedby={description ? describedId : undefined}
        viewBox={
          interactive ? zoom.viewBox : `${-MARGIN} ${-MARGIN} ${viewW} ${viewH}`
        }
        // Les gestes et le zoom lisent `getScreenCTM`, qui suit ce cadrage.
        preserveAspectRatio={
          dockCorner && portrait ? 'xMaxYMid meet' : undefined
        }
        className={`block touch-none select-none${tool ? ' uwh-board--draw' : ''}`}
        onPointerMove={interactive ? onPointerMove : undefined}
        onPointerUp={interactive ? endDrag : undefined}
        onPointerCancel={interactive ? endDrag : undefined}
        onPointerDown={interactive ? onBackgroundDown : undefined}
        onPointerDownCapture={interactive ? onPinchStart : undefined}
        onPointerMoveCapture={
          interactive ? zoom.capture.onPointerMoveCapture : undefined
        }
        onPointerUpCapture={
          interactive ? zoom.capture.onPointerUpCapture : undefined
        }
        onPointerCancelCapture={
          interactive ? zoom.capture.onPointerUpCapture : undefined
        }
      >
        <defs>
          {ARROW_KINDS.map(kind => (
            <marker
              key={kind}
              id={`tip-${kind}-${uid}`}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="4"
              markerHeight="4"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill={ARROW_STYLE[kind].stroke} />
            </marker>
          ))}
        </defs>
        <rect
          x={-MARGIN}
          y={-MARGIN}
          width={viewW}
          height={viewH}
          fill="var(--uwh-deck)"
        />
        <g ref={inner} transform={transform}>
          {/* Le bassin, puis le terrain dedans. */}
          <rect
            x={-POOL_MARGIN}
            y={-POOL_MARGIN}
            width={pitch.length + 2 * POOL_MARGIN}
            height={pitch.width + 2 * POOL_MARGIN}
            fill="var(--uwh-pool)"
          />
          <rect
            x={0}
            y={0}
            width={pitch.length}
            height={pitch.width}
            fill="var(--uwh-water)"
          />
          {markings.map((m, i) => (
            <MarkingShape key={i} marking={m} />
          ))}

          {/* LES ZONES DE L'ENTRAÎNEUR, sur l'eau, sous tout le jeu : elles
              ombrent un endroit, elles ne prennent aucun geste (ADR 0026).
              L'onglet « Étape » les liste pour qui ne voit pas le tableau. */}
          <g pointerEvents="none" aria-hidden="true">
            {marks.zones.map((zone, i) => (
              <ZoneMark key={`zone-${i}`} zone={zone} rotation={rotation} />
            ))}
            {preview && tool === 'zone' ? (
              <ZoneMark
                zone={zoneFromCorners(
                  zoneShape,
                  preview.from,
                  preview.to,
                  pitch
                )}
                rotation={rotation}
              />
            ) : null}
          </g>

          {/* Les champs de vision sous tout le reste : ils éclairent, ils ne
              cachent pas. */}
          {tactic.display.fieldOfView
            ? frame.referees
                .filter(r => !r.deck)
                .map(r => (
                  <path
                    key={`fov-${r.id}`}
                    d={sectorPath(r.x, r.y, FOV_RANGE, r.angle, FOV_APERTURE)}
                    fill={SIGNAL.light}
                    fillOpacity={0.28}
                    pointerEvents="none"
                  />
                ))
            : null}

          {paths.map(path => (
            <g
              key={`path-${path.id}`}
              className="uwh-path"
              data-path={path.id}
              pointerEvents="none"
              aria-hidden="true"
            >
              {path.swims.map(({ was, now, control, step }) => (
                <path
                  key={step}
                  d={
                    control
                      ? `M ${was.x} ${was.y} Q ${control.x} ${control.y} ${now.x} ${now.y}`
                      : `M ${was.x} ${was.y} L ${now.x} ${now.y}`
                  }
                  fill="none"
                  stroke={POOL.ink}
                  strokeOpacity={following ? 0.85 : 0.4}
                  strokeWidth={following ? 0.1 : 0.06}
                  strokeLinecap="round"
                />
              ))}
              {following
                ? path.swims.map(({ now, step }) => (
                    <UprightText
                      key={`step-${step}`}
                      x={now.x}
                      y={now.y}
                      rotation={rotation}
                      dy={-1}
                      size={0.38}
                    >
                      {step + 1}
                    </UprightText>
                  ))
                : null}
            </g>
          ))}

          {/* Les fantômes et le chemin parcouru depuis l'étape précédente —
              courbe quand la nage l'est. */}
          {ghosts.map(({ now, was, control }) => (
            <g key={`ghost-${now.id}`} pointerEvents="none" aria-hidden="true">
              <circle
                cx={was.x}
                cy={was.y}
                r={0.32}
                fill={TEAM[now.team].zone}
                fillOpacity={0.35}
                stroke={POOL.ink}
                strokeOpacity={0.4}
                strokeWidth={0.04}
              />
              <path
                data-swim={now.id}
                d={
                  control
                    ? `M ${was.x} ${was.y} Q ${control.x} ${control.y} ${now.x} ${now.y}`
                    : `M ${was.x} ${was.y} L ${now.x} ${now.y}`
                }
                fill="none"
                stroke={POOL.ink}
                strokeOpacity={0.45}
                strokeWidth={0.05}
                strokeDasharray="0.15 0.12"
              />
            </g>
          ))}

          {/* Sous les jetons : un glisser qui part d'un joueur le déplace,
              même quand la poignée est tout contre lui. */}
          {curving && curveHandle ? (
            <g
              className="uwh-curve-handle"
              data-curve-handle={curving.now.id}
              onPointerDown={e => startCurve(e, curving)}
              aria-hidden="true"
            >
              {labels.curveHandle ? <title>{labels.curveHandle}</title> : null}
              {/* Trois points : un trait d'un millimètre à bouts ronds, de la
                  largeur voulue À L'ÉCRAN (`index.css`). Un cercle au rayon
                  presque nul ne donnait qu'un anneau, et ne se touchait que
                  sur son bord. */}
              {['hit', 'ring', 'dot'].map(part => (
                <path
                  key={part}
                  className={`uwh-curve-handle__${part}`}
                  d={`M ${curveHandle.x} ${curveHandle.y} h 0.001`}
                  stroke={part === 'ring' ? SIGNAL.light : undefined}
                />
              ))}
            </g>
          ) : null}

          {/* Les flèches de l'étape : déplacements, passes, flicks. */}
          {[
            ...arrows,
            ...(preview && isArrowTool(tool)
              ? [{ kind: tool, ...preview }]
              : []),
          ].map((arrow, i) => (
            <path
              key={`arrow-${i}`}
              d={arrowPath(arrow)}
              fill="none"
              stroke={ARROW_STYLE[arrow.kind].stroke}
              strokeWidth={ARROW_STYLE[arrow.kind].width}
              strokeDasharray={ARROW_STYLE[arrow.kind].dash}
              strokeLinecap="round"
              markerEnd={marker(arrow.kind)}
              pointerEvents="none"
            />
          ))}

          {/* Les mots, par-dessus les flèches, sous les jetons (ADR 0026). */}
          {marks.words.length > 0 ? (
            <g pointerEvents="none" aria-hidden="true">
              {marks.words.map((word, i) => (
                <WordMark key={`word-${i}`} word={word} rotation={rotation} />
              ))}
            </g>
          ) : null}

          {line ? (
            <g pointerEvents="none">
              <line
                x1={line[0].x}
                y1={line[0].y}
                x2={line[1].x}
                y2={line[1].y}
                stroke={OFFICIAL.shirt}
                strokeWidth={0.07}
                strokeDasharray="0.12 0.12"
              />
              <UprightText
                x={(line[0].x + line[1].x) / 2}
                y={(line[0].y + line[1].y) / 2}
                rotation={rotation}
                dy={-0.35}
                size={0.4}
                color={OFFICIAL.label}
              >
                {labels.formatDistance(distance(line[0], line[1]))}
              </UprightText>
            </g>
          ) : null}

          {frame.players.map(p => (
            <g
              key={p.id}
              {...tokenProps(p.id, labels.player(p))}
              data-depth={p.surfaceness >= 0.5 ? 'surface' : 'bottom'}
              opacity={following && p.id !== following ? 0.35 : undefined}
            >
              <g transform={`translate(${p.x} ${p.y}) rotate(${p.angle})`}>
                <circle className="uwh-focus" r={1.15} fill="transparent" />
                {warnings?.has(p.id) ? (
                  <circle
                    r={1.25}
                    fill="none"
                    stroke={SIGNAL.apnea}
                    strokeWidth={0.1}
                    strokeDasharray="0.25 0.15"
                  />
                ) : null}
                {variant === 'pawns' ? (
                  <Pawn player={p} />
                ) : (
                  <Swimmer player={p} />
                )}
                {rotateHandle(p.id)}
              </g>
              <UprightText
                x={p.x}
                y={p.y}
                rotation={rotation}
                dy={0}
                size={variant === 'pawns' ? 0.55 : 0.3}
                color={TEAM[p.team].number}
                weight={700}
              >
                {p.number}
              </UprightText>
              {tactic.display.labels && p.name ? (
                <UprightText x={p.x} y={p.y} rotation={rotation} dy={1.05}>
                  {p.name}
                </UprightText>
              ) : null}
            </g>
          ))}

          {frame.referees.map(r => (
            <g
              key={r.id}
              {...tokenProps(r.id, labels.referee(r))}
              opacity={following ? 0.35 : undefined}
            >
              <g transform={`translate(${r.x} ${r.y}) rotate(${r.angle})`}>
                <circle className="uwh-focus" r={0.75} fill="transparent" />
                {r.deck ? (
                  <DeckRefereeShape selected={isSelected(r.id)} />
                ) : (
                  <RefereeShape selected={isSelected(r.id)} />
                )}
                {rotateHandle(r.id)}
              </g>
              <UprightText
                x={r.x}
                y={r.y}
                rotation={rotation}
                dy={0}
                size={0.4}
                color={SIGNAL.light}
                weight={700}
              >
                {r.deck ? '' : r.number}
              </UprightText>
              {tactic.display.labels && r.name ? (
                <UprightText x={r.x} y={r.y} rotation={rotation} dy={0.75}>
                  {r.name}
                </UprightText>
              ) : null}
            </g>
          ))}

          <g {...tokenProps(PUCK_ID, labels.puck)}>
            <circle
              className="uwh-focus"
              cx={frame.puck.x}
              cy={frame.puck.y}
              r={0.55}
              fill="transparent"
            />
            <circle
              cx={frame.puck.x}
              cy={frame.puck.y}
              r={0.2 + frame.puckHeight * 0.12}
              fill={PUCK.fill}
              stroke={PUCK.stroke}
              strokeWidth={0.08}
            />
          </g>

          {highlightAt ? (
            <circle
              className="uwh-guide-ring"
              cx={highlightAt.x}
              cy={highlightAt.y}
              r={1.45}
              fill="none"
              strokeWidth={0.16}
              pointerEvents="none"
              aria-hidden="true"
            />
          ) : null}
        </g>
      </svg>
      {choice ? (
        <div
          ref={choiceRef}
          className="uwh-choice"
          role="group"
          aria-label={whichLabel}
          style={{
            left: Math.min(
              Math.max(choice.x, 96),
              (wrapper.current?.clientWidth ?? 0) - 96
            ),
            top: choice.y,
          }}
        >
          <p className="uwh-choice__title" aria-hidden="true">
            {whichLabel}
          </p>
          {choice.ids.map(id => (
            <button
              key={id}
              type="button"
              className="uwh-choice__item"
              onClick={() => {
                select(id);
                setChoice(null);
                trackEvent('choix_jeton', { issue: 'choisi' });
              }}
            >
              {shortLabel(id)}
            </button>
          ))}
        </div>
      ) : null}
      {/* Sous le point touché, ou au-dessus dans le bas du tableau : le
          clavier d'un téléphone monte par là. */}
      {wordAt && tool === 'word' ? (
        <form
          ref={wordRef}
          className={
            wordAt.y > (wrapper.current?.clientHeight ?? 0) / 2
              ? 'uwh-choice uwh-word uwh-word--above'
              : 'uwh-choice uwh-word'
          }
          style={{
            left: Math.min(
              Math.max(wordAt.x, 120),
              (wrapper.current?.clientWidth ?? 0) - 120
            ),
            top: wordAt.y,
          }}
          onSubmit={event => {
            event.preventDefault();
            if (wordText.trim()) {
              addWord({ ...wordAt.point, text: wordText });
              noteUsage('word');
            }
            setWordAt(null);
          }}
        >
          <TextField
            label={labels.wordPrompt ?? ''}
            value={wordText}
            maxLength={MARK_TEXT_MAX}
            autoComplete="off"
            enterKeyHint="done"
            onChange={event => setWordText(event.target.value)}
          />
          <Button type="submit" size="sm" variant="primary">
            {labels.wordPlace ?? 'OK'}
          </Button>
        </form>
      ) : null}
      {interactive && zoom.zoomed ? (
        <button type="button" className="uwh-zoom-reset" onClick={zoom.reset}>
          {labels.resetZoom ?? '1:1'}
        </button>
      ) : null}
    </div>
  );
}
