/**
 * Les onglets du panneau contextuel, dans leur ordre d'affichage (ADR 0046).
 *
 * Quatre, rangés par OBJET : l'étape (ouverte en arrivant), le jeton (qui
 * s'ouvre au choix d'un joueur), les équipes, le terrain. « Règles » et
 * « Bassin » en faisaient deux pour douze contrôles : ils sont réunis dans
 * « Terrain ». L'apnée est dans la frise — c'est une affaire de temps —,
 * l'affichage dans le menu « Calques » posé sur le terrain (ADR 0017).
 */
export const PANEL_TABS = ['step', 'token', 'teams', 'pitch'] as const;

export type PanelTab = (typeof PANEL_TABS)[number];

/** Le champ du nom, que le double-clic sur un jeton met en main. */
export const INSPECTOR_NAME_ID = 'uwh-inspector-name';
