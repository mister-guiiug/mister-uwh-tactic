import { Link } from 'react-router-dom';
import {
  BookOpen,
  ChevronRight,
  Info,
  NotebookPen,
  Settings,
  Timer,
  UserRound,
  Users,
} from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { coverage } from '../../backend/index.ts';
import { useI18n } from '../../i18n/index.ts';

function Entry({
  to,
  icon,
  title,
  hint,
}: {
  to: string;
  icon: ReactNode;
  title: string;
  hint: string;
}) {
  return (
    <li>
      <Link to={to} className="uwh-entry">
        <span className="uwh-entry__icon" aria-hidden="true">
          {icon}
        </span>
        <span className="uwh-entry__text">
          <span className="uwh-entry__title">{title}</span>
          <span className="uwh-entry__hint">{hint}</span>
        </span>
        <ChevronRight size={20} aria-hidden="true" />
      </Link>
    </li>
  );
}

/** Un groupe : un vrai titre, et la liste qu'il nomme. */
function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className="uwh-entries-group">
      <h2 id={id} className="uwh-entries-group__title">
        {title}
      </h2>
      <ul className="uwh-entries" aria-labelledby={id}>
        {children}
      </ul>
    </section>
  );
}

/**
 * « PLUS » : ce qu'on ouvre moins, rangé derrière une seule entrée.
 *
 * La barre basse avait cinq entrées, dont deux (Réglages, À propos) qu'on
 * visite une fois — et le compte, sixième, caché au fond des réglages. Elle
 * en garde trois qui servent à chaque entraînement (Tableau, Schémas,
 * Séances — ADR 0018) et celle-ci ; chaque destination y dit en une ligne ce
 * qu'on y trouve, ce qu'une icône de barre ne peut pas faire.
 *
 * RANGÉ PAR USAGE, EN TROIS GROUPES TITRÉS (ADR 0047). Sept entrées à plat
 * mettaient le chrono de match, un outil du bord du bassin, au même rang
 * qu'« À propos » :
 *
 * - « Au bord du bassin » : ce qui sert pendant le match ;
 * - « Mon club » : ce qu'on y range de son équipe et de ses séances ;
 * - « Application » : ce qui règle l'application, ou parle d'elle.
 *
 * Le rail du bureau (`App.tsx`) suit le même rangement.
 */
export function PlusScreen() {
  const { t } = useI18n();
  return (
    <div className="uwh-entries-groups">
      <Group title={t('plus.groups.pool')}>
        <Entry
          to="/match"
          icon={<Timer size={22} />}
          title={t('match.title')}
          hint={t('match.plusHint')}
        />
      </Group>
      <Group title={t('plus.groups.club')}>
        <Entry
          to="/effectif"
          icon={<Users size={22} />}
          title={t('effectif.title')}
          hint={t('effectif.plusHint')}
        />
        <Entry
          to="/notes"
          icon={<NotebookPen size={22} />}
          title={t('notes.title')}
          hint={t('plus.notesHint')}
        />
      </Group>
      <Group title={t('plus.groups.app')}>
        <Entry
          to="/reglages"
          icon={<Settings size={22} />}
          title={t('settings.title')}
          hint={t('plus.settingsHint')}
        />
        <Entry
          to="/compte"
          icon={<UserRound size={22} />}
          title={t('account.title')}
          // « COMPTE » DIT VRAI DANS LES DEUX CAS (ADR 0047) : ce qu'apporte un
          // compte quand le backend est là, et qu'il n'y en a pas sinon. Il
          // annonçait une connexion « quand une synchronisation est
          // configurée », en production comme ailleurs.
          hint={t(
            coverage.kind === 'supabase'
              ? 'plus.accountHintOn'
              : 'plus.accountHintOff'
          )}
        />
        <Entry
          to="/lexique"
          icon={<BookOpen size={22} />}
          title={t('lexique.title')}
          hint={t('plus.lexiqueHint')}
        />
        <Entry
          to="/a-propos"
          icon={<Info size={22} />}
          title={t('about.title')}
          hint={t('plus.aboutHint')}
        />
      </Group>
    </div>
  );
}
