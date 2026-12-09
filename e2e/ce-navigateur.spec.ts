import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { nouveauSchema } from './gestes.ts';

/**
 * « CES N SCHÉMAS NE VIVENT QUE DANS CE NAVIGATEUR » DE BOUT EN BOUT
 * (ADR 0049). Sans compte — la suite tourne sans backend distant —,
 * l'entraîneur enregistre cinq schémas au tableau ; la bibliothèque le lui
 * dit d'une ligne, sans proposer de compte qu'elle ne saurait pas ouvrir.
 * « Exporter » télécharge toute la bibliothèque, et la ligne se tait, même
 * après un rechargement : le palier 5 est réglé.
 */
const enregistrer = async (page: Page, nom: string) => {
  await page.getByLabel('Nom du schéma').fill(nom);
  await page
    .getByRole('button', { name: /^Enregistrer/ })
    .first()
    .click();
  await expect(page.getByText(/Enregistré/).first()).toBeVisible();
};

const LIGNE = 'Ces 5 schémas ne vivent que dans ce navigateur.';

test('@critical cinq schémas sans compte : la ligne le dit, et « Exporter » les emporte', async ({
  page,
}) => {
  await page.goto('/');
  const noms = [
    'Sortie de mur',
    'Relais au fond',
    'Pressing haut',
    'Contre rapide',
    'Bloc à trois',
  ];
  for (const [i, nom] of noms.entries()) {
    if (i > 0) await nouveauSchema(page);
    await enregistrer(page, nom);
  }

  await page.goto('/schemas');
  await expect(page.getByText('5 schémas', { exact: true })).toBeVisible();
  const ligne = page.getByRole('note').filter({ hasText: LIGNE });
  await expect(ligne).toBeVisible();
  // Sans backend distant, pas de compte à créer : seulement l'export.
  await expect(
    ligne.getByRole('button', { name: 'Créer un compte' })
  ).toHaveCount(0);

  const download = page.waitForEvent('download');
  await ligne.getByRole('button', { name: 'Exporter', exact: true }).click();
  const fichier = await download;
  expect(fichier.suggestedFilename()).toMatch(/^schemas-.+\.json$/);
  const contenu = JSON.parse(await readFile(await fichier.path(), 'utf8')) as {
    tactics: { name: string }[];
  };
  expect(contenu.tactics.map(t => t.name).sort()).toEqual([...noms].sort());

  await expect(page.getByText(/^Bibliothèque exportée/)).toBeVisible();
  await expect(page.getByText(LIGNE)).toHaveCount(0);

  // Le palier est réglé sur l'appareil : rien au retour.
  await page.reload();
  await expect(page.getByText('5 schémas', { exact: true })).toBeVisible();
  await expect(page.getByText(LIGNE)).toHaveCount(0);
});
