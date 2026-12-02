import { expect, type Page } from '@playwright/test';

/**
 * LES GESTES DU TABLEAU QUI N'ONT PAS LA MÊME PLACE À TOUTES LES TAILLES
 * (ADR 0045). Une spec dit ce qu'elle fait — présenter, partager, passer en
 * 3D — ; ce fichier sait où est le bouton sur le bureau et au téléphone, et
 * les deux projets de la suite (chromium, mobile-chrome) passent par lui.
 *
 * Ni spec, ni état : `playwright.config.ts` ne joue que les `*.spec.ts`.
 */

/**
 * « PRÉSENTER » : un bouton de la barre, à toutes les tailles. Rend la
 * présentation, pour ce que la spec veut y vérifier.
 */
export async function presenter(page: Page) {
  await page.getByRole('button', { name: 'Présenter', exact: true }).click();
  const presentation = page.getByRole('dialog', { name: 'Présenter' });
  await expect(presentation).toBeVisible();
  return presentation;
}

/**
 * LA FEUILLE « PARTAGER » : son bouton est dans la barre dès 768 px ; au
 * téléphone, où la barre n'a que quatre places, elle s'ouvre depuis « ⋯ ».
 */
export async function ouvrirPartager(page: Page) {
  const bouton = page.getByRole('button', { name: 'Partager', exact: true });
  if (await bouton.isVisible()) {
    await bouton.click();
  } else {
    await page.getByRole('button', { name: 'Plus d’actions' }).click();
    await page
      .getByRole('dialog', { name: 'Plus d’actions' })
      .getByRole('button', { name: /^Partager/ })
      .click();
  }
  const feuille = page.getByRole('dialog', { name: 'Partager', exact: true });
  await expect(feuille).toBeVisible();
  return feuille;
}

/**
 * « NOUVEAU SCHÉMA » a quitté le menu « ⋯ » : la palette (Ctrl+K) le garde,
 * avec « Créer un schéma » dans la bibliothèque. Le tableau repart vierge ;
 * un brouillon non enregistré se rend par la notification (ADR 0008).
 */
export async function nouveauSchema(page: Page) {
  await page.keyboard.press('Control+k');
  const palette = page.getByRole('combobox', { name: 'Palette de commandes' });
  await palette.fill('Nouveau schéma');
  // Les commandes de la palette, pas les options d'une liste du panneau.
  await expect(
    page.getByRole('listbox', { name: 'Commandes' }).getByRole('option').first()
  ).toHaveText(/^Nouveau schéma/);
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Nom du schéma')).toHaveValue('');
}

/**
 * LA VUE 3D : un onglet de la rangée d'outils sur grand écran, en mode
 * complet ; un bouton posé sur le terrain ailleurs (téléphone, mode simple).
 */
export async function voirEn3d(page: Page) {
  const onglet = page.getByRole('tab', { name: '3D', exact: true });
  if (await onglet.isVisible()) await onglet.click();
  else await page.getByRole('button', { name: 'Voir en 3D' }).click();
}

/**
 * « RÉTABLIR » : dans la barre dès 768 px ; au téléphone, sous « ⋯ », et
 * seulement quand il y a de quoi rétablir.
 */
export async function retablir(page: Page) {
  const bouton = page.getByRole('button', { name: 'Rétablir', exact: true });
  if (await bouton.isVisible()) {
    await bouton.click();
    return;
  }
  await page.getByRole('button', { name: 'Plus d’actions' }).click();
  await page
    .getByRole('dialog', { name: 'Plus d’actions' })
    .getByRole('button', { name: 'Rétablir', exact: true })
    .click();
}
