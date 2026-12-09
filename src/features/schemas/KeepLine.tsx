import { Download, UserPlus, X } from 'lucide-react';
import { Button } from '@mister-guiiug/dev-pwa-config/react/button';
import { useI18n } from '../../i18n/index.ts';

/**
 * « CES N SCHÉMAS NE VIVENT QUE DANS CE NAVIGATEUR » (ADR 0049).
 *
 * UNE LIGNE, PAS UNE CARTE : la bibliothèque est un écran de travail, et ce
 * rappel ne doit pas pousser les vignettes vers le bas. Un texte, deux
 * boutons discrets, une croix. Ce qu'il dit et quand, c'est `keep.ts` ;
 * l'écran ne lui passe que le compte, et s'il y a un compte à créer.
 *
 * « Créer un compte » n'existe que si le backend Supabase est là
 * (`canSignUp`) : sans lui, l'écran de compte ne sait que dire « mode
 * local », et y envoyer serait une promesse qu'il ne tient pas.
 */
export function KeepLine({
  count,
  canSignUp,
  onExport,
  onAccount,
  onClose,
}: {
  count: number;
  canSignUp: boolean;
  onExport: () => void;
  onAccount: () => void;
  onClose: () => void;
}) {
  const { t, m, fmt } = useI18n();
  return (
    <div className="uwh-keep" role="note">
      <p className="uwh-keep__text m-0 text-supporting">
        {fmt.plural(count, m.schemas.keepLine, { count })}
      </p>
      <div className="uwh-keep__actions">
        <Button variant="ghost" size="sm" onClick={onExport}>
          <Download size={16} aria-hidden="true" />
          {t('schemas.keepExport')}
        </Button>
        {canSignUp ? (
          <Button variant="ghost" size="sm" onClick={onAccount}>
            <UserPlus size={16} aria-hidden="true" />
            {t('schemas.keepAccount')}
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          aria-label={t('schemas.keepClose')}
          onClick={onClose}
        >
          <X size={16} aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
