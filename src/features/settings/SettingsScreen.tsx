import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { UserRound } from 'lucide-react';
import { Button } from '@mister-guiiug/dev-pwa-config/react/button';
import { Card, CardHeader } from '@mister-guiiug/dev-pwa-config/react/card';
import { ConfirmDialog } from '@mister-guiiug/dev-pwa-config/react/confirm-dialog';
import { ConsentSection } from '@mister-guiiug/dev-pwa-config/react/consent-section';
import { SelectField } from '@mister-guiiug/dev-pwa-config/react/field';
import { PrivacyNotice } from '@mister-guiiug/dev-pwa-config/react/privacy-notice';
import { SegmentedControl } from '@mister-guiiug/dev-pwa-config/react/segmented-control';
import { useThemeContext } from '@mister-guiiug/dev-pwa-config/react/theme-provider';
import { useUiMode, type UiMode } from '../board/mode.ts';
import { dateSlug, downloadText } from '@mister-guiiug/dev-pwa-config/download';
import { loadLocale, useI18n, type Locale } from '../../i18n/index.ts';
import { LOCALE_NAMES } from '../../i18n/names.ts';
import { backend, coverage } from '../../backend/index.ts';
import { useNotes } from '../notes/store.ts';
import { useSchemas } from '../schemas/store.ts';
import { exportLibrary } from '../stockage/exportLibrary.ts';
import { deviceUsage } from '../../backend/device-space.ts';
import { configReport } from '../../app/config/env.ts';

/**
 * L'écran de réglages : le seul écran que TOUTES les apps de la famille ont, et
 * dont la COMPOSITION reste métier — c'est pourquoi le socle livre les briques
 * (`ChromePrefs`, `AppVersion`, `FamilyApps`, `ConfirmDialog`, `downloadText`)
 * et non l'écran. Onze apps en ont un, de 142 à 728 lignes.
 *
 * Ce qu'il montre ici et qui manque partout ailleurs : **le diagnostic de
 * configuration**. Une app déjà en ligne doit pouvoir dire ce qui lui manque et
 * sur quoi elle est retombée, au lieu de laisser croire qu'un compte distant
 * fonctionne alors que tout est resté sur l'appareil.
 *
 * IMPORTER, PAS SEULEMENT EXPORTER. Quinze apps du parc savent exporter ;
 * presque aucune ne sait relire son propre fichier à l'écran — et c'est le
 * seul moyen de changer d'appareil sans compte. Le fichier passe par le port
 * (`versioned-store.import()` en local), donc par le schéma : un fichier
 * d'une autre app ou tronqué est refusé sans rien effacer. Quand des notes
 * existent, l'import demande confirmation, parce qu'il REMPLACE.
 */
export function SettingsScreen() {
  const { t, m, fmt, locale, setLocale, locales } = useI18n();
  // Hors du fournisseur (un test monté seul), le thème suit le système.
  const themeContext = useThemeContext();
  const { mode: uiMode, choose: chooseMode } = useUiMode();
  const theme = themeContext?.theme ?? 'system';
  const schemas = useSchemas(state => state.schemas);
  const schemasReady = useSchemas(state => state.ready);
  const loadSchemas = useSchemas(state => state.load);
  const clear = useNotes(state => state.clear);
  const importJson = useNotes(state => state.importJson);
  const notes = useNotes(state => state.notes);
  const ready = useNotes(state => state.ready);
  const load = useNotes(state => state.load);
  const error = useNotes(state => state.error);
  useEffect(() => {
    if (!schemasReady) void loadSchemas();
  }, [schemasReady, loadSchemas]);
  const [confirming, setConfirming] = useState(false);

  // Ouvert directement (lien profond, rechargement), cet écran ne sait pas si
  // des notes existent tant que le port n'a pas été lu : sans cette lecture,
  // l'import remplacerait sans demander. La première version le faisait.
  useEffect(() => {
    if (!ready) void load();
  }, [ready, load]);
  const fileInput = useRef<HTMLInputElement>(null);
  /** Le fichier lu, en attente de confirmation parce que des notes existent. */
  const [pending, setPending] = useState<string | null>(null);
  const [imported, setImported] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  /**
   * LA PLACE OCCUPÉE (ADR 0048) : le `localStorage` d'environ 5 Mo est
   * partagé par toute la famille, et plein, il refuse d'écrire. Lue à
   * l'ouverture, relue après un import ou un effacement.
   */
  const [usage, setUsage] = useState(deviceUsage);
  const ko = (octets: number) => fmt.number(Math.ceil(octets / 1024));

  const exportNotes = async () => {
    const json = await backend.notes.export();
    if (json)
      downloadText(json, `notes-${dateSlug()}.json`, 'application/json');
  };

  const runImport = async (json: string) => {
    const count = await importJson(json);
    setImported(count);
    setFailed(count === null);
    setUsage(deviceUsage());
  };

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Remis à zéro tout de suite : choisir DEUX fois le même fichier doit
    // relancer l'import, et un `<input type=file>` ne signale pas un choix
    // identique au précédent.
    event.target.value = '';
    if (!file) return;
    const json = await file.text();
    if (notes.length > 0) setPending(json);
    else await runImport(json);
  };

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader title={t('settings.appearance')} />
        {/* LE THÈME EN MOTS, ET À UN SEUL ENDROIT (ADR 0017) : une icône
            de soleil, répétée dans chaque en-tête, ne disait ni l'état ni
            qu'un troisième choix — suivre le système — existait. */}
        <div className="uwh-prefs">
          <div className="uwh-prefs__row">
            <span className="uwh-prefs__label">{t('settings.theme')}</span>
            <SegmentedControl
              value={theme}
              onChange={value => themeContext?.setTheme(value)}
              ariaLabel={t('settings.theme')}
              options={[
                { value: 'light', label: t('settings.themeLight') },
                { value: 'dark', label: t('settings.themeDark') },
                { value: 'system', label: t('settings.themeSystem') },
              ]}
            />
          </div>
          {/* LE MODE DU TABLEAU (ADR 0020) : simple au téléphone par
              défaut, complet sur grand écran ; rien ne se perd en passant de
              l'un à l'autre. */}
          <div className="uwh-prefs__row">
            <span className="uwh-prefs__label">{t('simple.modeLabel')}</span>
            <SegmentedControl
              value={uiMode}
              onChange={value => chooseMode(value as UiMode, 'reglages')}
              ariaLabel={t('simple.modeLabel')}
              options={[
                { value: 'simple', label: t('simple.toSimple') },
                { value: 'advanced', label: t('simple.toAdvanced') },
              ]}
            />
          </div>
          <p className="uwh-muted m-0 text-supporting">
            {t('simple.modeHint')}
          </p>
          {/* CINQ LANGUES, UNE LISTE (ADR 0024) : cinq codes en onglets
              (« FR EN ES NL DE ») tenaient encore sur un téléphone, mais un
              code ne se lit que si l'on sait déjà qu'il est le sien. Chaque
              langue est nommée dans la sienne, `lang` compris, pour que le
              lecteur d'écran la prononce juste. */}
          <SelectField
            className="uwh-prefs__row"
            label={t('settings.language')}
            value={locale}
            // La langue chargée AVANT de basculer : sinon l'écran
            // resterait en français le temps du morceau.
            onChange={event => {
              const next = event.target.value as Locale;
              void loadLocale(next).then(() => setLocale(next));
            }}
          >
            {locales.map(code => (
              <option key={code} value={code} lang={code}>
                {LOCALE_NAMES[code]}
              </option>
            ))}
          </SelectField>
        </div>
      </Card>

      <Card>
        <CardHeader
          title={t('settings.data')}
          subtitle={t('settings.dataHint')}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={!schemasReady || schemas.length === 0}
            onClick={() => exportLibrary(schemas)}
          >
            {t('settings.exportSchemas')}
          </Button>
          <Button variant="outline" onClick={() => void exportNotes()}>
            {t('settings.export')}
          </Button>
          <Button variant="outline" onClick={() => fileInput.current?.click()}>
            {t('settings.import')}
          </Button>
          {/* Le vrai champ est masqué visuellement, pas retiré de l'arbre :
              il garde son nom accessible, et un test peut lui donner un
              fichier sans passer par la boîte de dialogue du système. */}
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            aria-label={t('settings.import')}
            onChange={event => void onFile(event)}
          />
          {/* « Effacer mes notes », et plus « Tout effacer » : le bouton
              n'a jamais touché aux schémas, et son libellé le laissait
              croire (audit UX du 18/11/2026). */}
          {/* DESTRUCTIF EN CONTOUR : en rouge plein, il pesait autant
              qu'un primaire. Le plein reste au bouton de la confirmation. */}
          <Button
            variant="outline"
            className="uwh-danger"
            onClick={() => setConfirming(true)}
          >
            {t('settings.reset')}
          </Button>
        </div>
        <p className="m-0 mt-3 text-supporting">
          {usage.origin > usage.app
            ? t('storage.usedOrigin', {
                app: ko(usage.app),
                origin: ko(usage.origin),
              })
            : t('storage.used', { app: ko(usage.app) })}
        </p>
        {imported !== null && (
          <p role="status" className="m-0 mt-3 text-supporting">
            {fmt.plural(imported, m.settings.imported, { count: imported })}
          </p>
        )}
        {failed && error && (
          <p role="alert" className="m-0 mt-3 text-supporting">
            {t('settings.importFailed', { error })}
          </p>
        )}
      </Card>

      {/* LA SYNCHRONISATION, EN MOTS. L'écran listait ici les variables
          `VITE_*` et leurs replis : juste pour qui déploie, illisible pour
          un entraîneur. La phrase dit où vivent les données ; le compte
          s'ouvre d'ici ; le diagnostic descend, replié, en bas d'écran. */}
      <Card>
        <CardHeader
          title={t('settings.sync')}
          subtitle={
            coverage.kind
              ? t('settings.syncRemote', { kind: coverage.kind })
              : t('settings.syncLocal')
          }
          action={
            <Link to="/compte" className="uwh-link">
              <UserRound size={18} aria-hidden="true" />
              {t('settings.accountOpen')}
            </Link>
          }
        />
      </Card>

      {/* LA MESURE D’AUDIENCE SE RETIRE ICI, EN UN CLIC, comme elle s’accepte
          au bandeau (RGPD, art. 7.3). Relevé du 29/09/2026 : dix-huit apps
          mesuraient après consentement, aucune ne permettait d’y revenir.
          Mêmes clé et chargeur que le bandeau d’`App.tsx`, titre au rang des
          `CardHeader`. Sans clé, la section ne rend rien : `empty:hidden`
          retire alors la carte restée vide. */}
      <Card className="empty:hidden">
        <PrivacyNotice
          env={import.meta.env}
          headingLevel={3}
          titleClassName="text-fluid-base font-semibold"
        />
        <ConsentSection
          posthogKey={import.meta.env.VITE_POSTHOG_KEY}
          loader={() => import('posthog-js/dist/module.slim.js')}
          headingLevel={3}
          titleClassName="text-fluid-base font-semibold"
        />
      </Card>

      <details className="uwh-details uwh-dev">
        <summary>{t('settings.developers')}</summary>
        <p
          className="m-0 text-supporting"
          style={{ color: 'var(--dwc-text-soft)' }}
        >
          {t('settings.developersHint')}
        </p>
        <p className="m-0 mt-3 text-supporting font-semibold">
          {t('settings.backend')} :{' '}
          <span className="font-normal">
            {coverage.kind ?? t('settings.backendLocal')}
          </span>
        </p>
        <ul className="m-0 mt-2 list-none p-0 text-supporting">
          {configReport().map(entry => (
            <li key={entry.name} className="flex justify-between gap-3 py-1">
              <code>{entry.name}</code>
              <span style={{ color: 'var(--dwc-text-soft)' }}>
                {entry.present ? '✓' : entry.fallback}
              </span>
            </li>
          ))}
        </ul>
      </details>

      <ConfirmDialog
        open={confirming}
        destructive
        title={t('settings.resetConfirm')}
        message={t('settings.resetBody')}
        onConfirm={() => {
          void clear().then(() => setUsage(deviceUsage()));
          setConfirming(false);
        }}
        onCancel={() => setConfirming(false)}
      />

      <ConfirmDialog
        open={pending !== null}
        title={t('settings.importConfirm')}
        message={t('settings.importBody')}
        onConfirm={() => {
          const json = pending;
          setPending(null);
          if (json !== null) void runImport(json);
        }}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}
