import type { ReactNode } from 'react';
import { useLocalStorage } from '@mister-guiiug/dev-pwa-config/react/use-local-storage';

/** Les replis que l'entraîneur a ouverts ou fermés, gardés par appareil. */
export const SECTIONS_KEY = 'mister-uwh-tactic:replis';

/** Ce qui est gardé, ou rien : la clé peut porter n'importe quoi. */
const readable = (stored: unknown): Record<string, unknown> =>
  stored !== null && typeof stored === 'object' && !Array.isArray(stored)
    ? (stored as Record<string, unknown>)
    : {};

interface Props {
  /** Le nom gardé avec l'état : `teams.defense`, `pitch.pool`… */
  id: string;
  title: string;
  children: ReactNode;
}

/**
 * UNE SECTION QU'ON OUVRE QUAND ON EN A BESOIN (ADR 0046). « Équipes »
 * empilait cinq sections sur 1 536 px pour 669 visibles : ce qui sert à
 * chaque phase reste ouvert, le reste tient sur une ligne, repliée au
 * départ, que son titre nomme.
 *
 * L'état est gardé par appareil : qui règle ses arbitres à chaque schéma
 * ouvre « Officiels » une fois. Une valeur illisible, et la section revient
 * repliée.
 */
export function PanelSection({ id, title, children }: Props) {
  const [stored, setStored] = useLocalStorage<unknown>(SECTIONS_KEY, {});
  const open = readable(stored)[id] === true;
  return (
    <details
      className="uwh-details uwh-section"
      open={open}
      onToggle={event => {
        const next = event.currentTarget.open;
        if (next !== open) {
          setStored((prev: unknown) => ({ ...readable(prev), [id]: next }));
        }
      }}
    >
      <summary>
        <h3 className="uwh-subtitle">{title}</h3>
      </summary>
      <div className="uwh-section__body uwh-stack uwh-stack--tight">
        {children}
      </div>
    </details>
  );
}
