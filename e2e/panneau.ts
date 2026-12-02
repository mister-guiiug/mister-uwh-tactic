import type { Locator, Page } from '@playwright/test';

/** Le panneau « Réglages du schéma » du mode complet. */
export const panneau = (page: Page): Locator =>
  page.getByRole('region', { name: 'Réglages du schéma', exact: true });

/**
 * La poignée de la feuille, au téléphone (ADR 0046) : le seul bouton du
 * panneau qui dise s'il est ouvert. À côté du terrain, elle n'existe pas.
 */
export const poignee = (page: Page): Locator =>
  page.locator('.uwh-panel__handle');

/**
 * OUVRIR UN ONGLET DU PANNEAU, à toute largeur. À côté du terrain, les
 * onglets sont là. Au téléphone, la feuille fermée ne montre que sa
 * poignée : on la touche d'abord, et les onglets paraissent.
 *
 * La feuille est lue sur le panneau une fois rendu, pas devinée d'après la
 * fenêtre : c'est l'application qui décide où passe le téléphone.
 */
export async function ouvrirOnglet(page: Page, nom: string) {
  const feuille = page.locator('.uwh-panel');
  await feuille.waitFor();
  if ((await feuille.getAttribute('data-sheet')) === 'peek') {
    await poignee(page).click();
  }
  await page.getByRole('tab', { name: nom, exact: true }).click();
}

/** Le repli du panneau qui porte ce titre. */
export const repli = (page: Page, titre: string): Locator =>
  page.locator('details.uwh-section', {
    has: page.getByRole('heading', { name: titre, exact: true }),
  });

/**
 * DÉPLIER UNE SECTION DU PANNEAU, si elle ne l'est pas : les sections moins
 * fréquentes d'« Équipes » et de « Terrain » sont repliées au départ.
 */
export async function deplier(page: Page, titre: string) {
  const section = repli(page, titre);
  if ((await section.getAttribute('open')) === null) {
    await section.locator('summary').click();
  }
  return section;
}
