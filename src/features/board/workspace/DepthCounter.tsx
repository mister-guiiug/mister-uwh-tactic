import { useMemo } from 'react';
import { useI18n } from '../../../i18n/index.ts';
import { bottomCount, teamsInWater } from '../depth.ts';
import { frameAt } from '../frame.ts';
import { useBoard } from '../store.ts';

/**
 * LE COMPTEUR « AU FOND », POSÉ SUR LE TERRAIN (ADR 0042) : combien de
 * joueurs de chaque équipe sont au fond, à l'image affichée. Il ne vivait que
 * dans la frise d'apnée, qu'on ouvre exprès ; c'est pourtant ce qu'on veut
 * lire en premier, et en lecture aussi.
 *
 * Chaque équipe a sa pastille, un petit pion à ses couleurs qui porte le
 * nombre : on la reconnaît sans lire de lettre. Le lecteur d'écran entend la
 * phrase entière de la frise d'apnée (`apnea.bottomNow`) ; le dessin lui est
 * caché. Pas de région vivante : la phrase changerait à chaque image de la
 * lecture, et l'étape racontée (ADR 0030) dit déjà qui plonge.
 *
 * Il ne prend aucun geste : un jeton dessous reste touchable. « Calques » le
 * masque (`display.bottomCount`).
 */
export function DepthCounter() {
  const { t } = useI18n();
  const tactic = useBoard(s => s.tactic);
  const playhead = useBoard(s => s.playhead);
  const frame = useMemo(() => frameAt(tactic, playhead), [tactic, playhead]);
  if (tactic.display.bottomCount === false) return null;
  const teams = teamsInWater(tactic);
  if (teams.length === 0) return null;
  const count = bottomCount(frame);
  return (
    <p className="uwh-depth" data-depth-counter="">
      <span className="sr-only">
        {t('apnea.bottomNow', { white: count.blanc, black: count.noir })}
      </span>
      <span className="uwh-depth__label" aria-hidden="true">
        {t('depth.counter')}
      </span>
      {teams.map(team => (
        <span
          key={team}
          className="uwh-depth__team"
          data-team={team}
          aria-hidden="true"
        >
          {count[team]}
        </span>
      ))}
    </p>
  );
}
