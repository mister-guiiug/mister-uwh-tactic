import type { ReactNode } from 'react';

/**
 * UNE ENTRÉE D'UNE FEUILLE D'ACTIONS — « Partager », « ⋯ » : une icône, le
 * nom du geste, et la phrase qui dit ce qu'il fait.
 *
 * LE NOM ACCESSIBLE EST CE QUI SE LIT : le nom, puis l'aide. Aucun
 * `aria-label` ne le réduit — il contredirait le texte visible (WCAG 2.5.3,
 * axe `label-content-name-mismatch`).
 */
export function MenuItem({
  icon,
  label,
  hint,
  disabled,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  hint?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        className="uwh-menu__item"
        disabled={disabled}
        onClick={onClick}
      >
        <span className="uwh-menu__icon" aria-hidden="true">
          {icon}
        </span>
        <span className="uwh-menu__text">
          <span>{label}</span>
          {hint ? <span className="uwh-menu__hint">{hint}</span> : null}
        </span>
      </button>
    </li>
  );
}
