import { useMemo } from 'react';
import { useI18n } from '../../i18n/index.ts';
import { apneaTable, type ApneaTable } from './apnea.ts';
import {
  alertFamilies,
  stepAlerts,
  type AlertFamily,
  type StepAlerts,
} from './checks.ts';
import { playerTitle, refereeTitle } from './labels.ts';
import {
  DECK_REFEREE_NUMBER,
  DEFAULT_MAX_SPEED,
  type Tactic,
} from './model.ts';
import { useBoard } from './store.ts';

type I18n = ReturnType<typeof useI18n>;

/** Ce qu'il faut pour dire les alertes d'une étape. */
export interface AlertContext {
  t: I18n['t'];
  fmt: I18n['fmt'];
  m: I18n['m'];
  tactic: Tactic;
  apnea: ApneaTable;
  step: number;
  alerts: StepAlerts;
}

/**
 * Les alertes de l'étape courante, avec de quoi les dire : l'onglet
 * « Étape » et l'indicateur de la frise s'en servent.
 */
export function useStepAlertContext(): AlertContext {
  const { t, fmt, m } = useI18n();
  const tactic = useBoard(s => s.tactic);
  const step = useBoard(s => s.step);
  const apnea = useMemo(() => apneaTable(tactic), [tactic]);
  const alerts = useMemo(
    () => stepAlerts(tactic, apnea, step),
    [tactic, apnea, step]
  );
  return { t, fmt, m, tactic, apnea, step, alerts };
}

/** Une famille d'alertes et ses phrases, dans l'ordre de `ALERT_FAMILIES`. */
export interface AlertGroup {
  family: AlertFamily;
  lines: string[];
}

/**
 * Le nom d'un jeton dans une alerte : « Blanc 2 (AC) », ou « Blanc 2 ». En
 * `short`, le seul prénom quand personne d'autre ne le porte : la phrase du
 * mode simple se lit d'un coup d'œil, et les pions y montrent le prénom.
 */
function nameOf(
  { t, tactic }: Pick<AlertContext, 't' | 'tactic'>,
  id: string,
  short = false
): string {
  const players = tactic.roster.players;
  const player = players.find(p => p.id === id);
  if (player) {
    const title = playerTitle(t, player);
    if (!player.name) return title;
    const unique = players.filter(p => p.name === player.name).length === 1;
    return short && unique ? player.name : `${title} (${player.name})`;
  }
  const referee = tactic.roster.referees.find(r => r.id === id);
  return referee
    ? refereeTitle(t, {
        deck: referee.number === DECK_REFEREE_NUMBER,
        number: referee.number,
      })
    : id;
}

const limitOf = (tactic: Tactic, id: string) =>
  tactic.roster.players.find(p => p.id === id)?.apnea ??
  tactic.display.apneaLimit;

const decimal = (fmt: I18n['fmt'], value: number) =>
  fmt.number(value, { maximumFractionDigits: 1 });

/**
 * LES ALERTES RANGÉES PAR FAMILLE (ADR 0043), dites comme dans l'onglet
 * « Étape » : le panneau et l'indicateur de la frise lisent les mêmes
 * phrases, écrites une fois.
 */
export function alertGroups(ctx: AlertContext): AlertGroup[] {
  const { t, fmt, tactic, apnea, step, alerts } = ctx;
  const maxSpeed = tactic.display.maxSpeed ?? DEFAULT_MAX_SPEED;
  const lines: Record<AlertFamily, string[]> = {
    apnea: alerts.apnea.map(id =>
      t('board.alertApnea', {
        name: nameOf(ctx, id),
        seconds: apnea.cells[id]?.[step]?.seconds ?? 0,
        limit: limitOf(tactic, id),
      })
    ),
    speed: alerts.fast.map(({ id, speed }) =>
      t('board.alertFast', {
        name: nameOf(ctx, id),
        speed: decimal(fmt, speed),
        limit: decimal(fmt, maxSpeed),
      })
    ),
    referees: [
      ...(alerts.blind ? [t('board.alertBlind')] : []),
      ...alerts.masked.map(({ referee, by }) =>
        t('board.alertMasked', {
          referee: nameOf(ctx, referee),
          player: nameOf(ctx, by),
        })
      ),
    ],
  };
  return alertFamilies(alerts).map(family => ({
    family,
    lines: lines[family],
  }));
}

/**
 * L'ALERTE EN UNE PHRASE, POUR LE MODE SIMPLE (ADR 0043) : la plus parlante
 * d'abord — l'apnée, puis le nageur le plus rapide, puis les arbitres —, et
 * combien il en reste. « Blanc 2 nage trop vite : 3,3 m/s, pour 2,5 au plus. Et 1
 * autre alerte. » Rien si l'étape n'en porte pas.
 */
export function alertSentence(ctx: AlertContext): string | null {
  const { t, fmt, m, tactic, apnea, step, alerts } = ctx;
  if (alerts.count === 0) return null;
  const fastest = [...alerts.fast].sort((a, b) => b.speed - a.speed)[0];
  const apneaId = alerts.apnea[0];
  const masked = alerts.masked[0];
  let first: string;
  if (apneaId !== undefined) {
    first = t('alerts.simple.apnea', {
      name: nameOf(ctx, apneaId, true),
      seconds: apnea.cells[apneaId]?.[step]?.seconds ?? 0,
      limit: limitOf(tactic, apneaId),
    });
  } else if (fastest) {
    first = t('alerts.simple.fast', {
      name: nameOf(ctx, fastest.id, true),
      speed: decimal(fmt, fastest.speed),
      limit: decimal(fmt, tactic.display.maxSpeed ?? DEFAULT_MAX_SPEED),
    });
  } else if (alerts.blind || !masked) {
    first = t('alerts.simple.blind');
  } else {
    first = t('alerts.simple.masked', {
      player: nameOf(ctx, masked.by, true),
      referee: nameOf(ctx, masked.referee, true),
    });
  }
  const rest = alerts.count - 1;
  return rest > 0
    ? `${first} ${fmt.plural(rest, m.alerts.simple.more, { count: rest })}`
    : first;
}

/**
 * LE NOM D'UNE PUCE DE LA FRISE (ADR 0043) : la famille de son alerte, ou
 * leur nombre quand elles sont mêlées. « Étape 2, vitesse au-delà du
 * maximum », « Étape 3, 2 alertes ».
 */
export function chipAlertLabel(
  { t, fmt, m }: Pick<AlertContext, 't' | 'fmt' | 'm'>,
  index: number,
  alerts: StepAlerts
): { label: string; families: AlertFamily[] } {
  const families = alertFamilies(alerts);
  const step = index + 1;
  const [only] = families;
  const label =
    families.length === 1 && only
      ? t(`alerts.chip.${only}`, { step })
      : t('alerts.chip.mixed', {
          step,
          alerts: fmt.plural(alerts.count, m.panel.alerts, {
            count: alerts.count,
          }),
        });
  return { label, families };
}
