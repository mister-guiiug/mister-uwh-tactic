import { useId } from 'react';
import { WavesArrowDown, WavesArrowUp } from 'lucide-react';
import { Button } from '@mister-guiiug/dev-pwa-config/react/button';
import { useI18n } from '../../../i18n/index.ts';
import { teamDivers } from '../depth.ts';
import { TEAMS, type Team } from '../model.ts';
import { boardStore, useBoard } from '../store.ts';

/**
 * TOUTE L'ÉQUIPE PLONGE OU REMONTE (ADR 0042), sur l'étape en cours : la
 * mise en place d'un engagement (tout le monde en surface), d'un temps fort
 * (tout le monde au fond), sans toucher six jetons un à un. Mêmes règles que
 * la sélection : les remplaçants restent sur le banc, un porteur qui remonte
 * lâche le palet, un seul pas à défaire. Un bouton qui ne changerait rien
 * est grisé.
 */
export function TeamDepthSection() {
  const { t } = useI18n();
  const tactic = useBoard(s => s.tactic);
  const step = useBoard(s => s.step);
  const titleId = useId();
  const hintId = useId();
  const poses = tactic.steps[step]?.poses ?? {};
  const teams = TEAMS.map(team => ({
    team,
    ids: teamDivers(tactic, step, team),
  })).filter(({ ids }) => ids.length > 0);
  if (teams.length === 0) return null;

  const name = (team: Team) =>
    team === 'blanc' ? t('board.teamWhite') : t('board.teamBlack');

  return (
    <section className="uwh-stack uwh-stack--tight" aria-labelledby={titleId}>
      <h3 className="uwh-subtitle" id={titleId}>
        {t('depth.title')}
      </h3>
      <p className="uwh-muted m-0 text-supporting" id={hintId}>
        {t('depth.hint', { step: step + 1 })}
      </p>
      {teams.map(({ team, ids }) => {
        const bottom = ids.filter(id => poses[id]?.surface === false).length;
        const labelId = `${titleId}-${team}`;
        return (
          <div
            key={team}
            className="uwh-stack uwh-stack--tight"
            role="group"
            aria-labelledby={labelId}
            aria-describedby={hintId}
            data-team-depth={team}
          >
            {/* Le nom de l'équipe suit celui du bouton : hors de son groupe,
                dans la liste des boutons d'un lecteur d'écran, « Toute
                l'équipe plonge » ne dirait pas laquelle. */}
            <span className="uwh-field__label" id={labelId}>
              {name(team)}
            </span>
            <div className="uwh-row">
              <Button
                variant="outline"
                aria-label={`${t('depth.teamDive')} (${name(team)})`}
                disabled={bottom === ids.length}
                onClick={() => boardStore.getState().setSurfaces(ids, false)}
              >
                <WavesArrowDown size={18} aria-hidden="true" />
                {t('depth.teamDive')}
              </Button>
              <Button
                variant="outline"
                aria-label={`${t('depth.teamUp')} (${name(team)})`}
                disabled={bottom === 0}
                onClick={() => boardStore.getState().setSurfaces(ids, true)}
              >
                <WavesArrowUp size={18} aria-hidden="true" />
                {t('depth.teamUp')}
              </Button>
            </div>
          </div>
        );
      })}
    </section>
  );
}
