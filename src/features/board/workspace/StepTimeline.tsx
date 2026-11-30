import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Plus,
  Timer,
} from 'lucide-react';
import { Button } from '@mister-guiiug/dev-pwa-config/react/button';
import { useToast } from '@mister-guiiug/dev-pwa-config/react/toast';
import { useI18n } from '../../../i18n/index.ts';
import { alertSentence, chipAlertLabel } from '../alertText.ts';
import { apneaTable } from '../apnea.ts';
import type { StepAlerts } from '../checks.ts';
import { MAX_STEPS, SPEEDS, boardStore, useBoard } from '../store.ts';
import { branchOf, forksOn, tourNext } from '../variants.ts';
import { AlertsPopover } from './AlertsPopover.tsx';
import { LinesPopover } from './LinesPopover.tsx';
import { noteUsage } from '../../../app/usage.ts';

/**
 * Sous cette largeur, en pixels, la frise passe sur deux rangs : sur un
 * seul, ses huit boutons et trois pastilles en demandent à peu près autant.
 */
const NARROW_BELOW = 640;

/**
 * LES LIBELLÉS SOUS LES ICÔNES (ADR 0043), quand la place le permet. Sur
 * deux rangs, les gestes ont toute la largeur du second : 456 px avec leurs
 * libellés et l'indicateur d'alertes, en néerlandais, la langue la plus
 * longue. Sur un rang, ils la partagent avec les pastilles, qui gardent
 * ainsi la place de trois ou quatre étapes. En deçà, l'icône seule et son
 * nom accessible, comme au téléphone.
 */
const LABELS_TWO_ROWS = 500;
const LABELS_ONE_ROW = 760;

interface Props {
  /** Les alertes de chaque étape qui en porte (`alertsByStep`). */
  alerted: ReadonlyMap<number, StepAlerts>;
  /** Le mode présentation : de grandes cibles, sans ajout d'étape. */
  big?: boolean;
  /** Le mode simple : ni vitesse ni apnée, l'essentiel (ADR 0020). */
  simple?: boolean;
  /** Ouvre la frise d'apnée. */
  onApnea?: () => void;
  /** L'enregistrement en direct est possible (hors présentation). Absent : pas de bouton. */
  canRecord?: boolean;
  /** Chaque valeur nouvelle ouvre les lignes de la phase (ADR 0039). */
  linesRequest?: number;
}

/**
 * LA FRISE DES ÉTAPES, épinglée sous le tableau : une phase de jeu EST une
 * suite d'étapes, et l'audit UX du 18/11/2026 trouvait cette suite rangée
 * dans une carte, sous le tableau, à 1 400 px du haut sur un téléphone.
 *
 * Une pastille par étape (l'étape courante marquée, un point rouge là où
 * une alerte joue, sa famille dans le nom), précédente et suivante, « + »
 * pour ajouter, et la lecture. La durée, la consigne et les flèches de
 * l'étape sont dans l'onglet « Étape » du panneau : la frise navigue, elle
 * n'édite pas.
 *
 * TOUT CE QUI EST TEMPS EST ICI (ADR 0017) : la vitesse de lecture, qui
 * était dans l'onglet « Étape », et la frise d'apnée, qui avait un onglet à
 * elle — une frise sous une autre frise.
 *
 * LES LIGNES DE LA PHASE AUSSI (ADR 0027) : la frise montre la ligne
 * affichée, ses étapes communes et ses embranchements, et un bouton dit
 * laquelle c'est — on y passe d'une ligne à l'autre, on en fait naître une.
 *
 * LES ALERTES ONT LEUR ENTRÉE (ADR 0043) : « Alertes (N) » à côté
 * d'« Apnée », en mode complet. En mode simple, toucher la pastille alertée
 * de l'étape courante dit l'alerte en une phrase.
 */
export function StepTimeline({
  alerted,
  big = false,
  simple = false,
  onApnea,
  canRecord,
  linesRequest,
}: Props) {
  const { t, fmt, m } = useI18n();
  const toast = useToast();
  const speed = useBoard(s => s.speed);
  const step = useBoard(s => s.step);
  const total = useBoard(s => s.tactic.steps.length);
  const steps = useBoard(s => s.tactic.steps);
  const playing = useBoard(s => s.playing);
  const playhead = useBoard(s => s.playhead);
  const recording = useBoard(s => s.recording);
  const doc = useBoard(s => s.doc);
  const line = useBoard(s => s.line);
  const actions = boardStore.getState();
  const list = useRef<HTMLOListElement>(null);
  const shown = playing ? Math.min(Math.floor(playhead), total - 1) : step;
  /*
   * LES VARIANTES SUR LA FRISE (ADR 0027) : sur une variante, les étapes
   * communes avec la principale ont un contour en tirets ; là où la phase
   * se sépare, une pastille porte un losange.
   */
  const branch = branchOf(doc, line);
  const forks = forksOn(doc, line);
  /*
   * LE NOM D'UNE PASTILLE DIT LA FAMILLE DE SON ALERTE (ADR 0043) : « apnée
   * au-delà du seuil » ne valait que pour une famille sur trois. Au survol,
   * les familles mêlées se nomment, puis la consigne.
   */
  const chip = (i: number) => {
    const alerts = alerted.get(i);
    const named = alerts ? chipAlertLabel({ t, fmt, m }, i, alerts) : null;
    let label = named?.label ?? t('board.stepChip', { step: i + 1 });
    const why =
      named && named.families.length > 1
        ? t('alerts.chipTitle', {
            label,
            families: named.families
              .map(family => t(`alerts.families.${family}`))
              .join(' · '),
          })
        : named?.label;
    if (branch !== null && i <= branch) {
      label = t('variants.chipCommon', { label });
    }
    if (forks.has(i)) label = t('variants.chipFork', { label });
    const title = [why, steps[i]?.note].filter(Boolean).join(' · ');
    return { label, title: title || undefined };
  };
  /*
   * EN MODE SIMPLE, la pastille alertée de l'étape courante dit pourquoi,
   * en une phrase (ADR 0043) : un message qui passe, pas un panneau de plus.
   */
  const explain = (i: number) => {
    const alerts = alerted.get(i);
    if (!simple || playing || i !== step || !alerts) return;
    const tactic = boardStore.getState().tactic;
    const sentence = alertSentence({
      t,
      fmt,
      m,
      tactic,
      apnea: apneaTable(tactic),
      step: i,
      alerts,
    });
    if (sentence) {
      toast.show(sentence, { id: 'alerte-etape', duration: 7_000 });
    }
  };
  // L'indicateur « Alertes » ne parle que de l'étape montrée, à l'arrêt.
  const current = playing ? undefined : alerted.get(step);
  // EN PRÉSENTATION, « suivant » au bout d'une ligne prend la suivante.
  const touring = big && step >= total - 1 && tourNext(doc, line) !== null;

  /*
   * LA FRISE ÉTROITE SE RANGE SUR DEUX RANGS : les pastilles entre
   * « précédente » et « suivante », les gestes dessous. Sur une ligne, à
   * 393 px de large en mode complet, il ne restait que 9 px aux pastilles
   * (relevé du 21/11/2026) : la frise ne montrait plus aucune étape. Mesurée
   * sur la frise elle-même, pas sur l'écran : à côté du panneau, une
   * tablette la rend aussi étroite qu'un téléphone.
   */
  const root = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const narrow = width > 0 && width < NARROW_BELOW;
  const twoRows = narrow && !big && (!simple || doc.variants !== undefined);
  const labels = !big && width >= (twoRows ? LABELS_TWO_ROWS : LABELS_ONE_ROW);

  /*
   * L'étape courante reste visible quand la frise défile en largeur. À la
   * main, et pas par `scrollIntoView` : celui-ci fait aussi défiler la PAGE
   * quand la frise est sous la ligne de flottaison.
   */
  useEffect(() => {
    const ol = list.current;
    const el = ol?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!ol || !el) return;
    const a = el.getBoundingClientRect();
    const b = ol.getBoundingClientRect();
    if (a.left < b.left) ol.scrollLeft -= b.left - a.left;
    else if (a.right > b.right) ol.scrollLeft += a.right - b.right;
  }, [shown]);

  const size = big ? 'lg' : 'md';
  const icon = big ? 26 : 20;

  return (
    <div
      ref={root}
      className="uwh-timeline"
      role="group"
      aria-label={t('board.steps')}
      data-big={big ? '' : undefined}
      data-narrow={twoRows ? '' : undefined}
      data-labels={labels ? '' : undefined}
    >
      <Button
        variant="ghost"
        size={size}
        iconOnly
        className="uwh-timeline__prev"
        aria-label={t('board.previous')}
        disabled={step === 0 && !playing}
        onClick={() => actions.goTo(step - 1)}
      >
        <ChevronLeft size={icon} aria-hidden="true" />
      </Button>
      <ol ref={list} className="uwh-timeline__steps">
        {Array.from({ length: total }, (_, i) => {
          const { label, title } = chip(i);
          return (
            <li key={i}>
              <button
                type="button"
                className="uwh-timeline__step"
                aria-current={i === shown ? 'step' : undefined}
                aria-label={label}
                data-warn={alerted.has(i) ? '' : undefined}
                data-common={branch !== null && i <= branch ? '' : undefined}
                data-fork={forks.has(i) ? '' : undefined}
                // L'alerte et la consigne au survol : on retrouve une étape
                // sans l'ouvrir.
                title={title}
                onClick={() => {
                  explain(i);
                  actions.goTo(i);
                }}
              >
                {i + 1}
              </button>
            </li>
          );
        })}
      </ol>
      {big ? null : (
        <Button
          variant="ghost"
          iconOnly
          className="uwh-timeline__tool"
          aria-label={t('board.addStep')}
          data-guide-target="step"
          disabled={total >= MAX_STEPS}
          onClick={actions.addStep}
        >
          <Plus size={20} aria-hidden="true" />
          <span className="uwh-timeline__label">{t('timeline.add')}</span>
        </Button>
      )}
      {/* Le mode simple ne crée pas de variante, il lit celles d'un schéma
          reçu (ADR 0020). En présentation, l'embranchement se choisit sur
          le tableau. */}
      {big || (simple && !doc.variants) ? null : (
        <LinesPopover readOnly={simple} openRequest={linesRequest} />
      )}
      {big || canRecord === undefined ? null : (
        <Button
          variant="ghost"
          iconOnly
          className="uwh-timeline__tool uwh-record"
          aria-label={t('board.record')}
          aria-pressed={recording}
          title={t('board.recordTitle')}
          disabled={!canRecord && !recording}
          onClick={() => {
            if (!recording) noteUsage('recording');
            actions.setRecording(!recording);
          }}
        >
          {/* Le point rouge d'un enregistreur ; en direct, le bouton entier
              passe au rouge et le point bat (ADR 0043). */}
          <span className="uwh-record__dot" aria-hidden="true" />
          <span className="uwh-timeline__label">{t('timeline.record')}</span>
        </Button>
      )}
      <Button
        variant="ghost"
        size={size}
        iconOnly
        className="uwh-timeline__next"
        aria-label={t('board.next')}
        disabled={step >= total - 1 && !playing && !touring}
        onClick={() => actions.advance(big)}
      >
        <ChevronRight size={icon} aria-hidden="true" />
      </Button>
      {big || simple ? null : (
        <Button
          variant="ghost"
          className="uwh-timeline__tool uwh-timeline__speed"
          aria-label={t('board.speedCycle', { speed: `×${fmt.number(speed)}` })}
          onClick={() =>
            actions.setSpeed(
              SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]!
            )
          }
        >
          {/* LE CHIFFRE EST DESSINÉ, PAS ÉCRIT (`::after`) : le texte visible
              d'un bouton doit figurer dans son nom, dans l'ordre (WCAG 2.5.3).
              « ×1 Vitesse » ne figurait pas dans « Vitesse de lecture : ×1,
              changer », que lisent les lecteurs d'écran. */}
          <span
            className="uwh-timeline__icon uwh-timeline__speed-value"
            data-value={`×${fmt.number(speed)}`}
            aria-hidden="true"
          />
          <span className="uwh-timeline__label">{t('timeline.speed')}</span>
        </Button>
      )}
      {/* « Apnée » ouvre la frise d'apnée, sans compter les alertes : elles
          ont leur indicateur, juste après (ADR 0043). */}
      {big || simple || !onApnea ? null : (
        <Button
          variant="ghost"
          className="uwh-timeline__tool uwh-timeline__apnea"
          aria-haspopup="dialog"
          onClick={onApnea}
        >
          <Timer size={20} aria-hidden="true" />
          <span className="uwh-timeline__label">{t('board.apneaOpen')}</span>
        </Button>
      )}
      {big || simple || !current ? null : (
        <AlertsPopover count={current.count} step={step} />
      )}
      <Button
        variant={playing ? 'secondary' : 'primary'}
        size={size}
        iconOnly
        className={big ? undefined : 'uwh-timeline__tool'}
        aria-label={playing ? t('board.pause') : t('board.play')}
        data-guide-target="play"
        disabled={total < 2}
        onClick={() => (playing ? actions.pause() : actions.play())}
      >
        {playing ? (
          <Pause size={icon - 2} aria-hidden="true" />
        ) : (
          <Play size={icon - 2} aria-hidden="true" />
        )}
        {big ? null : (
          <span className="uwh-timeline__label">
            {playing ? t('board.pause') : t('board.play')}
          </span>
        )}
      </Button>
      <span className="sr-only" aria-live="polite">
        {t('board.stepOf', { step: shown + 1, total })}
      </span>
    </div>
  );
}
