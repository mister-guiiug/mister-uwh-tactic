import { Link } from 'react-router-dom';
import { ChevronRight, Sparkles } from 'lucide-react';
import { Button } from '@mister-guiiug/dev-pwa-config/react/button';
import { useI18n } from '../../i18n/index.ts';
import { noteUsage, type Usage } from '../../app/usage.ts';
import type { ExampleId } from '../board/examples.ts';
import { useUiMode } from '../board/mode.ts';
import { ExampleItem } from '../schemas/ExampleItem.tsx';
import type { SchemasRequest } from '../schemas/request.ts';
import { useOpenExample } from '../schemas/useOpenExample.ts';
import { Popover } from '../../ui/Popover.tsx';
import { useWelcome } from './welcome.ts';

/**
 * LES TROIS EXEMPLES EN VEDETTE, et ce que chacun montre à qui arrive
 * (ADR 0047) :
 *
 * - l'engagement en 3-2-1 : la phase que tout joueur connaît, et celle que
 *   le tableau vide montre déjà — on reconnaît le départ, puis on le voit
 *   bouger. Plonger, nager, passer : tout ce qu'un schéma sait dire ;
 * - le changement d'aile : une phase de jeu ouverte, celle qu'on peine à
 *   expliquer avec les mains. Son aile libre est ombrée (ADR 0038) ;
 * - le deux contre un : un exercice, à trois joueurs. L'application sert
 *   aussi à préparer l'entraînement, pas seulement le match.
 *
 * Chacun a son geste dans la mesure d'usage : la table ci-dessous ne compile
 * pas si l'un d'eux n'en a pas.
 */
const FEATURED = [
  'kickoff',
  'wingSwitch',
  'twoOnOne',
] as const satisfies readonly ExampleId[];

const CHOSEN: Record<(typeof FEATURED)[number], Usage> = {
  kickoff: 'welcomeKickoff',
  wingSwitch: 'welcomeWingSwitch',
  twoOnOne: 'welcomeTwoOnOne',
};

/**
 * L'ACCUEIL DU PREMIER LANCEMENT (ADR 0047), sur le tableau, à la place de
 * la carte qui demandait de choisir un mode : une phrase qui dit ce que fait
 * l'application, puis deux gestes.
 *
 * - « Ouvrir un exemple » : trois exemples, un toucher chacun, et « Tous les
 *   exemples », qui mène au choix de la bibliothèque. Les exemples étaient
 *   deux écrans plus loin, et ce sont eux qui montrent ce que l'application
 *   sait faire ;
 * - « Commencer sur un tableau vide » : la carte part, le tableau est déjà là.
 *
 * LE MODE N'EST PLUS UNE QUESTION : une ligne discrète dit lequel est en
 * cours, et où se trouve l'autre.
 *
 * Elle ne bloque rien : le tableau reste utilisable dessous. Un exemple
 * ouvert la retire de lui-même (`welcome.ts`) ; le tableau vide, par son
 * bouton.
 */
export function WelcomeCard() {
  const { t } = useI18n();
  const { mode } = useUiMode();
  const close = useWelcome(s => s.close);
  const openExample = useOpenExample();

  return (
    <section className="uwh-welcome" aria-label={t('welcome.title')}>
      <p className="uwh-welcome__intro">{t('welcome.intro')}</p>
      <div className="uwh-welcome__actions">
        <Popover
          label={t('schemas.examplePick')}
          align="start"
          className="uwh-examples"
          trigger={props => (
            <Button size="sm" variant="primary" {...props}>
              <Sparkles size={16} aria-hidden="true" />
              {t('schemas.examplePick')}
            </Button>
          )}
        >
          {closePanel => (
            <ul className="uwh-menu">
              {FEATURED.map(id => (
                <ExampleItem
                  key={id}
                  id={id}
                  onPick={picked => {
                    closePanel();
                    noteUsage(CHOSEN[id]);
                    openExample(picked);
                  }}
                />
              ))}
              <li className="uwh-welcome__all">
                <Link
                  to="/schemas"
                  state={{ examples: true } satisfies SchemasRequest}
                  className="uwh-menu__item uwh-menu__item--compact"
                  onClick={() => noteUsage('welcomeAllExamples')}
                >
                  <span className="uwh-menu__text">
                    {t('welcome.allExamples')}
                  </span>
                  <ChevronRight size={18} aria-hidden="true" />
                </Link>
              </li>
            </ul>
          )}
        </Popover>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            noteUsage('welcomeBlank');
            close();
          }}
        >
          {t('welcome.blank')}
        </Button>
      </div>
      <p className="uwh-welcome__mode">
        {t(mode === 'simple' ? 'welcome.modeSimple' : 'welcome.modeAdvanced')}
      </p>
    </section>
  );
}
