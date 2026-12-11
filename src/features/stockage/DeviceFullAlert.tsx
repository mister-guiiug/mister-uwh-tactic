import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@mister-guiiug/dev-pwa-config/react/toast';
import { useI18n } from '../../i18n/index.ts';
import { coverage } from '../../backend/index.ts';
import {
  onDeviceFull,
  type DeviceFull,
  type DeviceWrite,
} from '../../backend/device-space.ts';
import { noteUsage, type Usage } from '../../app/usage.ts';
import type { Tactic } from '../board/model.ts';
import { boardStore } from '../board/store.ts';
import { useSchemas } from '../schemas/store.ts';
import { exportLibrary } from './exportLibrary.ts';

/**
 * LE SCHÉMA À EMPORTER, LU AU CLIC. Le toast reste ouvert pendant qu'on
 * continue de dessiner, et le brouillon ne réalerte pas dans l'épisode : la
 * copie de l'alerte vieillit. Si le tableau montre toujours ce schéma, c'est
 * son état présent qui part, pas celui du premier refus.
 */
function schemaToExport(refused?: Tactic): Tactic | undefined {
  if (!refused) return undefined;
  const present = boardStore.getState().doc;
  return present.id === refused.id ? present : refused;
}

/** Un seul message à la fois : le suivant remplace le précédent. */
export const DEVICE_FULL_TOAST = 'uwh-device-full';

const MESURE: Record<DeviceWrite, Usage> = {
  schema: 'deviceFullSchema',
  seance: 'deviceFullSeance',
  brouillon: 'deviceFullDraft',
  note: 'deviceFullNote',
  donnees: 'deviceFullData',
};

/**
 * « NON ENREGISTRÉ : LA PLACE MANQUE SUR CET APPAREIL » (ADR 0048).
 *
 * Le backend prévient quand une écriture qui comptait n'a pas pris — un
 * schéma, une séance, le brouillon, une note, une autre donnée — ; ce
 * composant le dit, où que l'on soit, par un toast du socle : sa région vivante le fait lire, et le ton
 * d'erreur le garde à l'écran jusqu'à ce qu'on le ferme.
 *
 * DEUX GESTES DANS LE MESSAGE, puisque le toast n'en porte qu'un :
 * « Exporter » — le fichier de la bibliothèque, celui des réglages, avec le
 * schéma qui n'a pas pu être écrit — et « Créer un compte », seulement quand
 * le backend Supabase est là : un compte garde ses schémas ailleurs que dans
 * ce stockage partagé. Le texte visible de chaque bouton est son nom
 * accessible (WCAG 2.5.3).
 */
export function DeviceFullAlert() {
  const { t } = useI18n();
  const toast = useToast();
  const navigate = useNavigate();

  useEffect(
    () =>
      onDeviceFull((event: DeviceFull) => {
        noteUsage(MESURE[event.what]);
        const fermer = () => toast.dismiss(DEVICE_FULL_TOAST);
        const exporter = async () => {
          const bibliotheque = useSchemas.getState();
          if (!bibliotheque.ready) await bibliotheque.load();
          exportLibrary(
            useSchemas.getState().schemas,
            schemaToExport(event.tactic)
          );
          fermer();
        };
        toast.show(
          <span className="uwh-device-full">
            <span>{t(`storage.full.${event.what}`)}</span>
            <span className="uwh-device-full__actions">
              <button
                type="button"
                className="uwh-link"
                onClick={() => void exporter()}
              >
                {t('storage.export')}
              </button>
              {coverage.kind === 'supabase' ? (
                <button
                  type="button"
                  className="uwh-link"
                  onClick={() => {
                    fermer();
                    void navigate('/compte');
                  }}
                >
                  {t('storage.createAccount')}
                </button>
              ) : null}
            </span>
          </span>,
          { tone: 'error', id: DEVICE_FULL_TOAST }
        );
      }),
    [t, toast, navigate]
  );

  return null;
}
