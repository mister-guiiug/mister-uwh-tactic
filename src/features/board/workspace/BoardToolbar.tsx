import {
  Armchair,
  ArrowUpRight,
  CircleDashed,
  Footprints,
  Hand,
  Highlighter,
  ScanEye,
  Spline,
  SquareDashed,
  Type,
  View,
  Waves,
} from 'lucide-react';
import { SegmentedControl } from '@mister-guiiug/dev-pwa-config/react/segmented-control';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useI18n } from '../../../i18n/index.ts';
import { ARROW_KINDS, ZONE_SHAPES, type ZoneShape } from '../model.ts';
import type { BoardTool } from '../Board2D.tsx';
import type { CameraPreset } from '../scene3d.ts';

export type View = '2d' | '3d' | 'both';
export type Tool = 'select' | BoardTool;

/**
 * LA RANGÉE SE SERRE AVANT DE SE REPLIER (ADR 0045), du plus lisible au plus
 * court : le mot entier à côté de l'icône ; le mot court (« Choisir »,
 * « Déplacer ») ; le mot court sous l'icône ; l'icône seule, qui garde son
 * nom pour un lecteur d'écran et le dit au survol.
 */
const DENSITIES = ['full', 'short', 'stacked', 'icons'] as const;
type Density = (typeof DENSITIES)[number];

/**
 * Quand même l'icône seule déborde (l'outil « Zone » et ses formes au
 * téléphone, les deux vues côte à côte) : le mot sous l'icône, et la rangée
 * défile au téléphone, ou se replie sur grand écran (`data-wraps`).
 */
const FALLBACK: Density = 'stacked';

interface Props {
  view: View;
  onView: (view: View) => void;
  /**
   * Le choix de la vue est-il dans la rangée ? Sinon, il est posé sur le
   * terrain, près de « Calques » (`ViewToggle`).
   */
  showView: boolean;
  /** « Côte à côte » n'a de sens que sur un écran large. */
  allowBoth: boolean;
  show2d: boolean;
  show3d: boolean;
  tool: Tool;
  onTool: (tool: Tool) => void;
  camera: CameraPreset;
  onCamera: (camera: CameraPreset) => void;
  /** La forme des zones, choisie à côté de l'outil « Zone » (ADR 0026). */
  zoneShape: ZoneShape;
  onZoneShape: (shape: ZoneShape) => void;
}

/**
 * Une option d'icône ET de mot. Au téléphone, le mot passe sous l'icône
 * (ADR 0017) — il disparaissait, et un segment d'icône seule laissait
 * deviner ce qu'un « flick » veut dire. Quand le mot est long, une forme
 * courte s'affiche (« Déplacer ») ; la longue reste le nom accessible, et
 * l'infobulle d'un segment réduit à son icône.
 */
const segment = (
  icon: ReactNode,
  text: string,
  short: string | undefined,
  bare: boolean
) => (
  <span className="uwh-seg" title={bare ? text : undefined}>
    {icon}
    <span
      className={short ? 'uwh-seg__text uwh-seg__text--long' : 'uwh-seg__text'}
    >
      {text}
    </span>
    {short ? (
      <span className="uwh-seg__text uwh-seg__short" aria-hidden="true">
        {short}
      </span>
    ) : null}
  </span>
);

const TOOL_ICON: Record<Tool, ReactNode> = {
  select: <Hand size={18} aria-hidden="true" />,
  move: <Footprints size={18} aria-hidden="true" />,
  pass: <ArrowUpRight size={18} aria-hidden="true" />,
  flick: <Spline size={18} aria-hidden="true" />,
  zone: <Highlighter size={18} aria-hidden="true" />,
  word: <Type size={18} aria-hidden="true" />,
};

const SHAPE_ICON: Record<ZoneShape, ReactNode> = {
  ellipse: <CircleDashed size={18} aria-hidden="true" />,
  rect: <SquareDashed size={18} aria-hidden="true" />,
};

/**
 * LES COMMANDES DE LA VUE, collées au tableau : quelle vue, et ce que fait
 * le doigt sur le terrain (l'outil) ou d'où l'on regarde (la caméra).
 * L'outil n'agit que sur la 2D, la caméra que sur la 3D : chacun ne paraît
 * qu'avec la vue qu'il pilote.
 *
 * UNE SEULE RANGÉE (ADR 0045). La vue avait la sienne, 54 px au-dessus des
 * outils : au bureau, 176 px de barres passaient avant le terrain (relevé du
 * 02/12/2026). Elle rejoint les outils, et la rangée choisit elle-même la
 * forme la plus lisible qui tient dans sa largeur (`DENSITIES`) — mesurée
 * sur la rangée, pas sur l'écran : à côté du panneau, une tablette la rend
 * aussi étroite qu'un téléphone, et l'allemand n'a pas la largeur du
 * français.
 */
export function BoardToolbar({
  view,
  onView,
  showView,
  allowBoth,
  show2d,
  show3d,
  tool,
  onTool,
  camera,
  onCamera,
  zoneShape,
  onZoneShape,
}: Props) {
  const { t, locale } = useI18n();
  /*
   * LA FORME QUI TIENT : on essaie chaque densité, de la plus lisible à la
   * plus courte, et on garde la première qui ne déborde pas. L'essai se fait
   * sur l'attribut, avant la peinture : la rangée ne paraît jamais dans une
   * forme d'essai. Refait quand la rangée change de largeur ou de contenu (la
   * vue, l'outil « Zone » et ses formes, la langue).
   */
  const root = useRef<HTMLDivElement>(null);
  const [density, setDensity] = useState<Density>('full');
  /** Aucune forme ne tient sur une rangée. */
  const [wraps, setWraps] = useState(false);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const fit = () => {
      // Sur une rangée, le temps de mesurer : repliée, rien ne déborderait.
      delete el.dataset.wraps;
      const chosen = DENSITIES.find(candidate => {
        el.dataset.density = candidate;
        return el.scrollWidth <= el.clientWidth;
      });
      el.dataset.density = chosen ?? FALLBACK;
      if (!chosen) el.dataset.wraps = '';
      setDensity(chosen ?? FALLBACK);
      setWraps(!chosen);
    };
    fit();
    if (typeof ResizeObserver === 'undefined') return;
    // On écoute la colonne du tableau, qui a la largeur de la rangée et dont
    // la taille ne dépend pas d'elle : changer de forme change la hauteur de
    // la rangée, et s'écouter soi-même relancerait la mesure dans la même
    // image (« ResizeObserver loop »).
    const observer = new ResizeObserver(fit);
    observer.observe(el.parentElement ?? el);
    return () => observer.disconnect();
  }, [showView, allowBoth, show2d, show3d, tool, locale]);
  /*
   * LA FORME PARAÎT AU BOUT DE LA RANGÉE, qui défile au téléphone : elle
   * vient sous le doigt au lieu de naître hors de l'écran.
   */
  const shapes = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (tool === 'zone') {
      shapes.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
  }, [tool]);
  // Réduit à son icône, un segment dit son nom au survol.
  const option = (icon: ReactNode, text: string, short?: string) =>
    segment(icon, text, short, density === 'icons');
  return (
    <div
      ref={root}
      className="uwh-toolbar"
      data-density={density}
      data-wraps={wraps ? '' : undefined}
    >
      {showView ? (
        <SegmentedControl
          ariaLabel={t('board.view')}
          value={view}
          onChange={value => onView(value as View)}
          options={[
            { value: '2d', label: t('board.view2d') },
            { value: '3d', label: t('board.view3d') },
            ...(allowBoth
              ? [{ value: 'both', label: t('board.viewBoth') }]
              : []),
          ]}
        />
      ) : null}
      {show2d ? (
        <SegmentedControl
          ariaLabel={t('board.tool')}
          value={tool}
          onChange={value => onTool(value as Tool)}
          options={[
            {
              value: 'select',
              label: option(
                TOOL_ICON.select,
                t('board.toolSelect'),
                t('board.toolSelectShort')
              ),
            },
            ...ARROW_KINDS.map(kind => ({
              value: kind,
              label: option(
                TOOL_ICON[kind],
                t(`arrows.${kind}`),
                kind === 'move' ? t('board.toolMoveShort') : undefined
              ),
            })),
            // Ombrer une zone, poser un mot : à côté des flèches (ADR 0026).
            {
              value: 'zone',
              label: option(TOOL_ICON.zone, t('marks.toolZone')),
            },
            {
              value: 'word',
              label: option(TOOL_ICON.word, t('marks.toolWord')),
            },
          ]}
        />
      ) : null}
      {show2d && tool === 'zone' ? (
        <div ref={shapes}>
          <SegmentedControl
            ariaLabel={t('marks.shape')}
            value={zoneShape}
            onChange={value => onZoneShape(value as ZoneShape)}
            options={ZONE_SHAPES.map(shape => ({
              value: shape,
              label: option(SHAPE_ICON[shape], t(`marks.${shape}`)),
            }))}
          />
        </div>
      ) : null}
      {show3d ? (
        <SegmentedControl
          ariaLabel={t('board.camera')}
          value={camera}
          onChange={value => onCamera(value as CameraPreset)}
          options={[
            {
              value: 'tribune',
              label: option(
                <Armchair size={18} aria-hidden="true" />,
                t('board.cameraStand')
              ),
            },
            {
              value: 'dessus',
              label: option(
                <View size={18} aria-hidden="true" />,
                t('board.cameraTop')
              ),
            },
            {
              value: 'immersion',
              label: option(
                <Waves size={18} aria-hidden="true" />,
                t('board.cameraUnderwater'),
                t('board.cameraUnderwaterShort')
              ),
            },
            {
              value: 'suivi',
              label: option(
                <ScanEye size={18} aria-hidden="true" />,
                t('board.cameraPov'),
                t('board.cameraPovShort')
              ),
            },
          ]}
        />
      ) : null}
    </div>
  );
}
