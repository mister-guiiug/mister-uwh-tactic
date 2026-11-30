import { TriangleAlert } from 'lucide-react';
import { Button } from '@mister-guiiug/dev-pwa-config/react/button';
import { useI18n } from '../../../i18n/index.ts';
import { Popover } from '../../../ui/Popover.tsx';
import { alertGroups, useStepAlertContext } from '../alertText.ts';
import { StepAlertGroups } from '../panels/StepAlerts.tsx';

interface Props {
  /** Le nombre d'alertes de l'étape courante (au moins une). */
  count: number;
  /** L'étape courante, comptée depuis zéro. */
  step: number;
}

/**
 * L'INDICATEUR « ALERTES (N) » DE LA FRISE (ADR 0043), à côté d'« Apnée »
 * et non plus sur lui : l'étape 2 de l'engagement en 3-2-1 affichait « 5 »
 * sur « Apnée » quand ses cinq alertes portaient toutes sur la vitesse.
 *
 * Il ne paraît que si l'étape courante en porte, et ouvre au-dessus de
 * lui la liste par famille — la même que l'onglet « Étape », sans ouvrir le
 * panneau : au téléphone, la feuille couvrirait le terrain.
 */
export function AlertsPopover({ count, step }: Props) {
  const { t } = useI18n();
  const title = t('board.alertsTitle', { step: step + 1 });
  return (
    <Popover
      label={title}
      align="end"
      placement="above"
      className="uwh-alerts-pop"
      trigger={props => (
        <Button
          variant="ghost"
          iconOnly
          className="uwh-timeline__tool uwh-timeline__alerts"
          aria-label={t('alerts.open', { count })}
          title={title}
          {...props}
        >
          <span className="uwh-timeline__icon">
            <TriangleAlert size={20} aria-hidden="true" />
            {/* Dessiné (`::after`), comme le chiffre de « Vitesse » : « 2
                Alertes » visible ne figurait pas dans « Alertes (2) ». */}
            <span
              className="uwh-timeline__count"
              data-count={count}
              aria-hidden="true"
            />
          </span>
          <span className="uwh-timeline__label">{t('alerts.short')}</span>
        </Button>
      )}
    >
      {() => <AlertsContent title={title} />}
    </Popover>
  );
}

/** Le contenu, lu à l'ouverture : rien ne se calcule tant qu'il est fermé. */
function AlertsContent({ title }: { title: string }) {
  const context = useStepAlertContext();
  return (
    <div className="uwh-alerts uwh-stack uwh-stack--tight">
      <p className="uwh-subtitle m-0">{title}</p>
      <StepAlertGroups groups={alertGroups(context)} />
    </div>
  );
}
