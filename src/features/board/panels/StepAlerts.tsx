import { useId } from 'react';
import { TriangleAlert } from 'lucide-react';
import { useI18n } from '../../../i18n/index.ts';
import {
  alertGroups,
  useStepAlertContext,
  type AlertGroup,
} from '../alertText.ts';

/**
 * LES ALERTES RANGÉES PAR FAMILLE (ADR 0043) : l'apnée, la vitesse, les
 * arbitres, chacune nommée, ses phrases dessous. Une liste par famille, que
 * son nom désigne : un lecteur d'écran l'annonce, un test la trouve.
 *
 * L'onglet « Étape » et l'indicateur « Alertes » de la frise la montrent
 * tous deux : elle s'écrit ici, une fois.
 */
export function StepAlertGroups({ groups }: { groups: AlertGroup[] }) {
  const { t } = useI18n();
  const id = useId().replace(/:/g, '');
  return (
    <div className="uwh-alerts__groups">
      {groups.map(({ family, lines }) => (
        <div key={family} className="uwh-alerts__group">
          <p id={`${id}-${family}`} className="uwh-alerts__family">
            {t(`alerts.families.${family}`)}
          </p>
          <ul className="uwh-alerts__list" aria-labelledby={`${id}-${family}`}>
            {lines.map(line => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/**
 * LES ALERTES DE L'ÉTAPE, DITES EN CLAIR : qui dépasse son apnée, qui va
 * trop vite pour arriver à temps, et ce que les arbitres ne voient pas
 * (`checks.ts`). La frise marque l'étape ; ici, on lit pourquoi.
 */
export function StepAlerts() {
  const context = useStepAlertContext();
  const { t, step, alerts } = context;
  if (alerts.count === 0) return null;

  return (
    <section className="uwh-alerts" aria-labelledby="uwh-alerts-title">
      <h3 id="uwh-alerts-title" className="uwh-subtitle">
        <TriangleAlert size={16} aria-hidden="true" />
        {t('board.alertsTitle', { step: step + 1 })}
      </h3>
      <StepAlertGroups groups={alertGroups(context)} />
    </section>
  );
}
