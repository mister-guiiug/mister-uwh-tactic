import { useI18n } from '../../i18n/index.ts';
import type { ExampleId } from '../board/examples.ts';

/**
 * UN EXEMPLE DANS UNE LISTE DE CHOIX : son nom, et ce que la phase montre.
 * La même rangée dans la bibliothèque et à l'accueil du premier lancement
 * (ADR 0047).
 *
 * LE NOM ACCESSIBLE EST CE QUI SE LIT : le nom, puis l'aide. Un `aria-label`
 * réduit au nom contredisait le texte visible (WCAG 2.5.3, axe
 * `label-content-name-mismatch`) — comme le menu « ⋯ ».
 */
export function ExampleItem({
  id,
  onPick,
}: {
  id: ExampleId;
  onPick: (id: ExampleId) => void;
}) {
  const { m } = useI18n();
  return (
    <li>
      <button
        type="button"
        // Le nom au-dessus de l'aide : la colonne de `uwh-menu__text`,
        // portée par le bouton lui-même.
        className="uwh-menu__item uwh-menu__item--stacked"
        onClick={() => onPick(id)}
      >
        <span className="uwh-menu__name">{m.schemas.examples[id].name}</span>
        <span className="uwh-menu__hint">{m.schemas.examples[id].hint}</span>
      </button>
    </li>
  );
}
