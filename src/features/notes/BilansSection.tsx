import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '@mister-guiiug/dev-pwa-config/react/card';
import { SkeletonGroup } from '@mister-guiiug/dev-pwa-config/react/skeleton';
import { useI18n } from '../../i18n/index.ts';
import { seancesWithBilan } from '../seances/model.ts';
import { useSeances } from '../seances/store.ts';

/**
 * LES BILANS DES SÉANCES, SOUS LES NOTES LIBRES (ADR 0050). Le bilan vit dans
 * la séance — c'est là qu'il s'écrit, et c'est avec elle qu'il suit le
 * compte. Cette section ne fait que les rassembler : les séances qui en ont
 * un, la plus récemment écrite d'abord, chacune menant à son éditeur.
 *
 * Elle lit le magasin des séances, celui de l'écran Séances : rien n'est
 * copié, donc rien ne peut diverger.
 */
export function BilansSection({ className }: { className?: string }) {
  const { t, fmt } = useI18n();
  // Un sélecteur par champ ; le tri se fait hors du sélecteur, qui rendrait
  // sinon un tableau neuf à chaque lecture.
  const seances = useSeances(state => state.seances);
  const ready = useSeances(state => state.ready);
  const load = useSeances(state => state.load);
  useEffect(() => {
    if (!ready) void load();
  }, [ready, load]);
  const bilans = useMemo(() => seancesWithBilan(seances), [seances]);

  return (
    <section className={className} aria-labelledby="uwh-bilans-title">
      <h2 id="uwh-bilans-title" className="uwh-outside__title">
        {t('notes.bilansTitle')}
      </h2>
      {!ready ? (
        <SkeletonGroup label={t('seances.loading')} lines={2} />
      ) : bilans.length === 0 ? (
        <p className="uwh-muted mt-2 mb-0 text-supporting">
          {t('notes.bilansEmpty')}{' '}
          <Link to="/seances">{t('notes.bilansToSeances')}</Link>
        </p>
      ) : (
        <ul className="mt-3 flex list-none flex-col gap-2 p-0">
          {bilans.map(seance => (
            <li key={seance.id}>
              <Card className="min-w-0">
                <Link to={`/seances/${seance.id}`} className="uwh-bilan__name">
                  {seance.name || t('seances.untitled')}
                </Link>
                <p className="uwh-muted m-0 text-supporting">
                  {t('notes.bilanOn', {
                    when: fmt.dateTime(seance.bilanAt ?? seance.updatedAt, {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    }),
                  })}
                </p>
                <p className="uwh-bilan__text">{seance.bilan}</p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
