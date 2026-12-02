import { useState } from 'react';
import { Crosshair } from 'lucide-react';
import { Button } from '@mister-guiiug/dev-pwa-config/react/button';
import {
  SelectField,
  TextField,
} from '@mister-guiiug/dev-pwa-config/react/field';
import { useToast } from '@mister-guiiug/dev-pwa-config/react/toast';
import { useI18n } from '../../../i18n/index.ts';
import { PITCH_LIMITS, REFEREE_PAIRS, type RefereePair } from '../model.ts';
import { FLICK_HEIGHT } from '../frame.ts';
import { SITUATIONS, type Situation } from '../situations.ts';
import { boardStore, defaultPitchStore, useBoard } from '../store.ts';
import { Switch } from '../workspace/Switch.tsx';
import { PanelSection } from './PanelSection.tsx';

/**
 * LES SITUATIONS DU RÈGLEMENT replacent l'étape en cours : engagement, palet
 * neutre, palet d'avantage, tir de pénalité. « Annuler » la rend.
 */
function Situations() {
  const { t } = useI18n();
  const toast = useToast();
  const actions = boardStore.getState();
  const [situation, setSituation] = useState<Situation>('equal');
  const label = (s: Situation) => t(`situations.${s}`);

  return (
    <section className="uwh-stack uwh-stack--tight">
      <h3 className="uwh-subtitle">{t('situations.title')}</h3>
      <p className="uwh-muted m-0 text-supporting">{t('situations.hint')}</p>
      <SelectField
        label={t('situations.pick')}
        value={situation}
        onChange={event => setSituation(event.target.value as Situation)}
      >
        {SITUATIONS.map(s => (
          <option key={s} value={s}>
            {label(s)}
          </option>
        ))}
      </SelectField>
      <p className="uwh-rule m-0 text-supporting">
        {t(`situations.rule.${situation}`)}
      </p>
      <Button
        variant="primary"
        onClick={() => {
          actions.applySituation(situation);
          toast.show(t('situations.done', { name: label(situation) }), {
            tone: 'success',
          });
        }}
      >
        {t('situations.apply')}
      </Button>
    </section>
  );
}

/** LES OFFICIELS qui font appliquer le règlement, et ce qu'on dessine d'eux. */
function Officials() {
  const { t } = useI18n();
  const counts = useBoard(s => s.tactic.counts);
  const display = useBoard(s => s.tactic.display);
  const actions = boardStore.getState();

  return (
    <>
      <SelectField
        label={t('board.refereeCount')}
        value={counts.referees}
        onChange={event =>
          actions.setCount('referees', Number(event.target.value))
        }
      >
        {[0, 2, 3].map(n => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </SelectField>
      <SelectField
        label={t('board.refereeLine')}
        value={display.refereeLine ?? ''}
        disabled={counts.referees < 2}
        onChange={event =>
          actions.setDisplay({
            refereeLine:
              event.target.value === ''
                ? null
                : (event.target.value as RefereePair),
          })
        }
      >
        <option value="">{t('board.refereeLineNone')}</option>
        {REFEREE_PAIRS.filter(pair =>
          pair.split('-').every(n => Number(n) <= counts.referees)
        ).map(pair => (
          <option key={pair} value={pair}>
            {t('board.refereeLinePair', { a: pair[0]!, b: pair[2]! })}
          </option>
        ))}
      </SelectField>
      <Switch
        label={t('board.deckRefereeShown')}
        checked={counts.deckReferee}
        onChange={actions.setDeckReferee}
      />
      <Switch
        label={t('board.fieldOfView')}
        checked={display.fieldOfView}
        onChange={value => actions.setDisplay({ fieldOfView: value })}
      />
      {/* LES ARBITRES DE L'EAU SUIVENT LE PALET, de part et d'autre : avec
          le champ de vision affiché, l'onglet Étape dit ensuite si l'un
          d'eux le voit (`checks.ts`). */}
      <div className="uwh-stack uwh-stack--tight">
        <div>
          <Button
            variant="outline"
            disabled={counts.referees === 0}
            onClick={actions.followPuck}
          >
            <Crosshair size={18} aria-hidden="true" />
            {t('board.followPuck')}
          </Button>
        </div>
        <p className="uwh-muted m-0 text-supporting">
          {t('board.followPuckHint')}
        </p>
      </div>
    </>
  );
}

/**
 * LE BASSIN : ses dimensions (le schéma suit, mis à l'échelle) et celui du
 * club. Ce qu'on dessine par-dessus le jeu est dans « Calques », sur le
 * terrain (ADR 0017).
 */
function Pool() {
  const { t, fmt } = useI18n();
  const toast = useToast();
  const pitch = useBoard(s => s.tactic.pitch);
  const [club, setClub] = useState(() => defaultPitchStore.load());
  const isClub =
    club.length === pitch.length &&
    club.width === pitch.width &&
    club.depth === pitch.depth;
  const metres = (value: number) =>
    fmt.number(value, { maximumFractionDigits: 2 });

  /** Le bassin du schéma devient celui de chaque schéma neuf. */
  const remember = () => {
    const kept = { ...pitch };
    defaultPitchStore.save(kept);
    setClub(kept);
    toast.show(t('board.poolRemembered'), { tone: 'success' });
  };
  const actions = boardStore.getState();

  const field = (key: 'length' | 'width' | 'depth', label: string) => (
    <TextField
      label={label}
      type="number"
      inputMode="decimal"
      min={PITCH_LIMITS[key].min}
      max={PITCH_LIMITS[key].max}
      step={key === 'depth' ? 0.05 : 0.5}
      value={pitch[key]}
      onChange={event => {
        const value = Number(event.target.value);
        if (Number.isFinite(value) && event.target.value !== '') {
          actions.setPitch({ [key]: value });
        }
      }}
    />
  );

  return (
    <>
      <div className="uwh-grid-3">
        {field('length', t('board.length'))}
        {field('width', t('board.width'))}
        {field('depth', t('board.depthField'))}
      </div>
      <p className="uwh-muted m-0 text-supporting">{t('board.poolHint')}</p>
      <p className="m-0 text-supporting" aria-live="polite">
        {t('board.poolDefault', {
          length: metres(club.length),
          width: metres(club.width),
          depth: metres(club.depth),
        })}
      </p>
      <Button variant="outline" disabled={isClub} onClick={remember}>
        {t('board.poolRemember')}
      </Button>
    </>
  );
}

/** LE PALET : la hauteur d'un flick (ADR 0019), réglable par schéma. */
function Puck() {
  const { t } = useI18n();
  const flickHeight = useBoard(s => s.tactic.display.flickHeight);
  const actions = boardStore.getState();

  return (
    <TextField
      label={t('board.flickHeight')}
      hint={t('board.flickHeightHint')}
      type="number"
      inputMode="numeric"
      min={20}
      max={150}
      value={Math.round((flickHeight ?? FLICK_HEIGHT) * 100)}
      onChange={event => {
        const cm = Number(event.target.value);
        if (Number.isFinite(cm) && cm >= 20 && cm <= 150) {
          actions.setDisplay({ flickHeight: cm / 100 });
        }
      }}
      className="w-36"
    />
  );
}

/**
 * LE TERRAIN (ADR 0046) : là où l'on joue et selon quelles règles. « Règles »
 * et « Bassin » faisaient deux onglets pour douze contrôles ; les voici
 * réunis, RANGÉS PAR FRÉQUENCE D'USAGE :
 *
 * 1. les situations du règlement, qui replacent l'étape en cours — à chaque
 *    phase qui part d'un arrêt de jeu ; ouvertes ;
 * 2. les officiels — leur nombre et ce qu'on dessine d'eux par schéma, les
 *    replacer autour du palet par étape ;
 * 3. le bassin — une fois par club, retenu pour les schémas neufs, puis à
 *    chaque bassin qu'on ne connaît pas ;
 * 4. le palet — la hauteur d'un flick, presque jamais.
 *
 * Les trois dernières sections se déplient, et l'appareil s'en souvient.
 */
export function PitchPanel() {
  const { t } = useI18n();
  return (
    <div className="uwh-stack">
      <Situations />
      <div className="uwh-sections">
        <PanelSection id="pitch.officials" title={t('board.officials')}>
          <Officials />
        </PanelSection>
        <PanelSection id="pitch.pool" title={t('board.pool')}>
          <Pool />
        </PanelSection>
        <PanelSection id="pitch.puck" title={t('board.puckSection')}>
          <Puck />
        </PanelSection>
      </div>
    </div>
  );
}
