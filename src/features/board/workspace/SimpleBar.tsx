import { useId, useMemo } from 'react';
import { ArrowUpRight, CircleDot, Route, Waves, X } from 'lucide-react';
import { Button } from '@mister-guiiug/dev-pwa-config/react/button';
import { useToast } from '@mister-guiiug/dev-pwa-config/react/toast';
import { useI18n } from '../../../i18n/index.ts';
import { frameAt } from '../frame.ts';
import { playerTitle } from '../labels.ts';
import { isSubstitute } from '../model.ts';
import { boardStore, useBoard } from '../store.ts';
import { noteUsage } from '../../../app/usage.ts';

interface Props {
  /** Le passeur, pendant « Passe à… » : on attend le receveur. */
  passFrom: string | null;
  onPassStart: (id: string) => void;
  onPassCancel: () => void;
  /** « Tous les réglages » : passe en mode complet. */
  onAdvanced: () => void;
}

/**
 * LA BARRE DU MODE SIMPLE, posée sur le tableau (ADR 0020). Elle dit ce
 * qu'on peut faire, EN TOUTES LETTRES — la barre du mode complet n'a que des
 * icônes :
 *
 * - rien de choisi : comment s'y prendre, et le chemin vers tous les réglages ;
 * - un joueur choisi : au fond ou en surface, le palet, « Passe à… ». La
 *   passe part du palet, donc du fond (ADR 0041) : « Passe à… » est grisé
 *   pour un joueur en surface ou sans le palet, et dit pourquoi ;
 * - pendant « Passe à… » : touchez le receveur, ou annulez.
 */
/**
 * LE MOT D'UN GESTE, EN DEUX LONGUEURS. Le long partout où la barre a la
 * place ; le court au téléphone tenu droit, où quatre gestes et la croix
 * tiennent sur une rangée de 341 px. Le nom accessible du bouton est toujours
 * le long (`aria-label`) : le court en est un morceau, comme l'exige WCAG
 * 2.5.3 — un test le vérifie dans les cinq langues.
 */
function Words({ long, short }: { long: string; short: string }) {
  return (
    <>
      <span className="uwh-simplebar__long">{long}</span>
      <span className="uwh-simplebar__short" aria-hidden="true">
        {short}
      </span>
    </>
  );
}

export function SimpleBar({
  passFrom,
  onPassStart,
  onPassCancel,
  onAdvanced,
}: Props) {
  const { t } = useI18n();
  const tactic = useBoard(s => s.tactic);
  const playhead = useBoard(s => s.playhead);
  const step = useBoard(s => s.step);
  const selected = useBoard(s => s.selected);
  const followed = useBoard(s => s.followed);
  const actions = boardStore.getState();
  const whyId = useId();
  const toast = useToast();
  const frame = useMemo(() => frameAt(tactic, playhead), [tactic, playhead]);

  if (passFrom) {
    return (
      <div className="uwh-simplebar" role="group" aria-label={t('simple.pass')}>
        {/* SA PROPRE CLASSE : elle partageait celle du nom du joueur, coupé à
            96 px au téléphone — « Touchez le joueur qui reç… ». */}
        <span className="uwh-simplebar__prompt" role="status">
          {t('simple.passPick')}
        </span>
        <Button variant="ghost" onClick={onPassCancel}>
          {t('simple.cancel')}
        </Button>
      </div>
    );
  }

  const player = frame.players.find(p => p.id === selected);
  if (!player || isSubstitute(player)) {
    return (
      <div
        className="uwh-simplebar"
        role="group"
        aria-label={t('simple.title')}
      >
        <span className="uwh-simplebar__hint">{t('simple.hint')}</span>
        <Button variant="ghost" size="sm" onClick={onAdvanced}>
          {t('simple.allSettings')}
        </Button>
      </div>
    );
  }

  const surface = player.surfaceness >= 0.5;
  const carries = tactic.steps[step]?.carrier === player.id;
  // Le porteur est au fond par construction (`carry.ts`) : en surface, on
  // dit d'abord de plonger.
  const passBlocked = surface
    ? t('passing.needsBottom')
    : carries
      ? null
      : t('passing.needsPuck');
  const puckLabel = carries ? t('board.dropPuck') : t('board.givePuck');
  const title = [playerTitle(t, player), player.name]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="uwh-simplebar" role="group" aria-label={title}>
      <span className="uwh-simplebar__title" aria-hidden="true">
        {title}
      </span>
      <Button
        variant="outline"
        size="sm"
        className="uwh-simplebar__act"
        aria-pressed={!surface}
        data-guide-target="dive"
        onClick={() => actions.setSurface(player.id, !surface)}
      >
        <Waves size={16} aria-hidden="true" />
        <span className="uwh-simplebar__word">
          {surface ? t('simple.dive') : t('simple.surface')}
        </span>
      </Button>
      <Button
        variant="outline"
        size="sm"
        className="uwh-simplebar__act"
        aria-label={puckLabel}
        aria-pressed={carries}
        data-guide-target="puck"
        onClick={() => actions.setCarrier(carries ? null : player.id)}
      >
        <CircleDot size={16} aria-hidden="true" />
        <Words long={puckLabel} short={t('simple.puckShort')} />
      </Button>
      {/* BLOQUÉ, MAIS PAS MUET (`react/use-action-guard` du socle) : le
          bouton reste atteignable par `aria-disabled`, et dit pourquoi. La
          raison se lit à côté quand la place existe ; au téléphone tenu
          droit, où la barre tient sur une rangée, un toucher la dit. */}
      <Button
        variant="outline"
        size="sm"
        className="uwh-simplebar__act"
        aria-label={t('simple.pass')}
        aria-disabled={passBlocked ? true : undefined}
        aria-describedby={passBlocked ? whyId : undefined}
        onPointerUp={
          passBlocked
            ? () => toast.show(passBlocked, { id: 'passe-bloquee' })
            : undefined
        }
        onClick={() => onPassStart(player.id)}
      >
        <ArrowUpRight size={16} aria-hidden="true" />
        <Words long={t('simple.pass')} short={t('simple.passShort')} />
      </Button>
      {passBlocked ? (
        <span id={whyId} className="uwh-simplebar__why">
          {passBlocked}
        </span>
      ) : null}
      {/* SA NAGE (ADR 0036) : son chemin sur toute la phase. */}
      <Button
        variant="outline"
        size="sm"
        className="uwh-simplebar__act"
        aria-label={t('follow.short')}
        aria-pressed={followed === player.id}
        onClick={() => {
          if (followed !== player.id) noteUsage('follow');
          actions.setFollowed(followed === player.id ? null : player.id);
        }}
      >
        <Route size={16} aria-hidden="true" />
        <Words long={t('follow.short')} short={t('simple.swimShort')} />
      </Button>
      <Button
        variant="ghost"
        size="sm"
        iconOnly
        aria-label={t('simple.deselect')}
        onClick={() => actions.select(null)}
      >
        <X size={16} aria-hidden="true" />
      </Button>
    </div>
  );
}
