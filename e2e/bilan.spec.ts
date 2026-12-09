import { expect, test, type Page } from '@playwright/test';
import {
  decodeJson,
  decodeJsonCompressed,
} from '../src/features/board/share.ts';
import { seanceCodeFromHash } from '../src/features/seances/link.ts';
import { nouveauSchema } from './gestes.ts';

/**
 * LE BILAN D'UNE SÉANCE (ADR 0050) : proposé à la fin de la présentation,
 * écrit dans l'éditeur de la séance, retrouvé dans les Notes du coach — et
 * absent du lien pour les joueurs comme du lien pour modifier.
 */

const BILAN = 'Romain décroche trop tôt ; la sortie de mur reste lente.';

const enregistrer = async (page: Page, nom: string) => {
  await page.getByLabel('Nom du schéma').fill(nom);
  await page
    .getByRole('button', { name: /^Enregistrer/ })
    .first()
    .click();
  await expect(page.getByText(/Enregistré/).first()).toBeVisible();
};

/** Ce que porte un lien de séance, relu comme le ferait l'application. */
async function contenu(lien: string) {
  const shared = seanceCodeFromHash(new URL(lien).hash);
  expect(shared).not.toBeNull();
  const raw = shared!.compressed
    ? await decodeJsonCompressed(shared!.code)
    : decodeJson(shared!.code);
  return JSON.stringify(raw);
}

test.describe('@critical le bilan d’une séance', () => {
  test('s’écrit à la fin de la séance, se retrouve dans les notes, et ne part pas avec les liens', async ({
    page,
    browser,
    baseURL,
  }) => {
    await page.goto('/');
    await enregistrer(page, 'Sortie de mur');
    await nouveauSchema(page);
    await enregistrer(page, 'Relais au fond');

    await page.goto('/seances');
    await page.getByRole('button', { name: 'Nouvelle séance' }).click();
    await page.getByLabel('Nom de la séance').fill('Mardi');
    const choix = page.getByLabel('Schéma à ajouter');
    const ajouter = page.getByRole('button', { name: 'Ajouter à la séance' });
    await choix.selectOption({ label: 'Sortie de mur' });
    await ajouter.click();
    await choix.selectOption({ label: 'Relais au fond' });
    await ajouter.click();

    // La séance présentée jusqu'au bout : « Écrire le bilan » à la dernière
    // phase, et pas avant.
    await page.getByRole('button', { name: 'Présenter la séance' }).click();
    const presentation = page.getByRole('dialog', { name: 'Présenter' });
    await expect(presentation.getByText('Phase 1 / 2')).toBeVisible();
    const versBilan = presentation.getByRole('button', {
      name: 'Écrire le bilan',
    });
    await expect(versBilan).toHaveCount(0);
    await presentation.getByRole('button', { name: 'Phase suivante' }).click();
    await expect(presentation.getByText('Phase 2 / 2')).toBeVisible();
    await versBilan.click();

    // L'éditeur de la séance, la présentation finie.
    await expect(presentation).toHaveCount(0);
    await expect(page.getByLabel('Nom de la séance')).toHaveValue('Mardi');
    const champ = page.getByRole('textbox', { name: 'Bilan de la séance' });
    await champ.fill(BILAN);
    await expect(page.getByText(/^Bilan modifié le /)).toBeVisible();

    // Le lien pour les joueurs, et celui pour modifier : sans le bilan.
    await page.getByRole('button', { name: 'Partager', exact: true }).click();
    const feuille = page.getByRole('dialog', { name: 'Partager la séance' });
    const lienModifier = await feuille
      .getByLabel('Lien de la séance')
      .inputValue();
    await feuille.getByRole('tab', { name: 'Pour les joueurs' }).click();
    const lienJoueurs = await feuille
      .getByLabel('Lien pour les joueurs')
      .inputValue();
    expect(lienJoueurs).toMatch(/#zsp=/);
    for (const lien of [lienJoueurs, lienModifier]) {
      const porte = await contenu(lien);
      expect(porte).toContain('Relais au fond');
      expect(porte).not.toContain('Romain');
    }
    await page.keyboard.press('Escape');

    // Les Notes du coach rassemblent les bilans ; le nom mène à la séance.
    await page.goto('/notes');
    const bilans = page.getByRole('region', { name: 'Bilans des séances' });
    await expect(bilans.getByText(BILAN)).toBeVisible();
    await bilans.getByRole('link', { name: 'Mardi' }).click();
    await expect(
      page.getByRole('textbox', { name: 'Bilan de la séance' })
    ).toHaveValue(BILAN);

    // UN AUTRE NAVIGATEUR, celui du joueur : la séance se présente, et rien
    // du bilan n'apparaît, ni à l'écran ni dans ce que l'appareil garde.
    const ailleurs = await browser.newContext({
      baseURL,
      locale: 'fr-FR',
      storageState: {
        cookies: [],
        origins: [
          {
            origin: new URL(lienJoueurs).origin,
            localStorage: [
              {
                name: 'mister-uwh-tactic:mode',
                value: JSON.stringify('advanced'),
              },
            ],
          },
        ],
      },
    });
    const joueur = await ailleurs.newPage();
    await joueur.goto(lienJoueurs);
    const chezLeJoueur = joueur.getByRole('dialog', { name: 'Présenter' });
    await expect(chezLeJoueur.getByText('Phase 1 / 2')).toBeVisible();
    await chezLeJoueur.getByRole('button', { name: 'Phase suivante' }).click();
    await expect(chezLeJoueur.getByText('Phase 2 / 2')).toBeVisible();
    // Reçue pour être montrée, elle n'a pas d'éditeur où écrire un bilan.
    await expect(
      chezLeJoueur.getByRole('button', { name: 'Écrire le bilan' })
    ).toHaveCount(0);
    await expect(joueur.locator('body')).not.toContainText('Romain');
    const garde = await joueur.evaluate(() => JSON.stringify(localStorage));
    expect(garde).not.toContain('Romain');
    await ailleurs.close();
  });
});
