import { expect, test, type Page } from '@playwright/test';
import { createTactic, playerId } from '../src/features/board/model.ts';
import { encodeTactic } from '../src/features/board/share.ts';
import { E2E_ORIGIN } from './origin.ts';

/**
 * UNE PASSE PART DU FOND ET Y ARRIVE (ADR 0041), de bout en bout : elle
 * part du palet, au bout de la crosse du porteur, et son receveur porte le
 * palet à l'étape suivante, au fond.
 */
const W1 = playerId('blanc', 1);
const W3 = playerId('blanc', 3);

const tokens = (page: Page, name: RegExp) => page.getByRole('button', { name });
const steps = (page: Page) => page.locator('.uwh-timeline__step');
const toast =
  'Passe de Blanc 1 à Blanc 3, qui plonge pour la recevoir : il porte le palet à l’étape 2.';

/**
 * Blanc 1 au fond, le palet au bout de sa crosse ; Blanc 3 en surface, six
 * mètres devant lui. Ni Noirs, ni remplaçants, ni arbitres : rien d'autre
 * sous le doigt.
 */
function phase() {
  const t = createTactic({ id: 'e2e-passe', name: 'Passe' });
  t.counts.noir = 0;
  t.counts.substitutes = { blanc: 0, noir: 0 };
  t.counts.referees = 0;
  t.counts.deckReferee = false;
  const step = t.steps[0]!;
  step.poses[W1] = { x: 10, y: 7.5, angle: 0, surface: false };
  step.poses[W3] = { x: 16, y: 7.5, angle: 0, surface: true };
  step.carrier = W1;
  return t;
}

/**
 * Le centre d'un joueur à l'écran, lu dans la page : l'origine du groupe
 * que place son `transform`, que le terrain soit couché ou dressé. La boîte
 * d'un nageur, bras et crosse compris, n'est pas centrée sur lui.
 */
const centreOf = (page: Page, id: string) =>
  page.evaluate(id => {
    const g = document.querySelector<SVGGraphicsElement>(
      `[data-token="${id}"] > g`
    )!;
    const p = new DOMPoint(0, 0).matrixTransform(g.getScreenCTM()!);
    return { x: p.x, y: p.y };
  }, id);

test.describe('@critical la passe, en mode complet', () => {
  test('l’outil « Passe » parti du porteur transmet le palet au joueur touché', async ({
    page,
  }) => {
    await page.goto(`/#s=${encodeTactic(phase())}`);
    await expect(page.getByLabel('Nom du schéma')).toHaveValue('Passe');
    await expect(
      page.getByRole('button', { name: 'Palet, porté par Blanc 1' })
    ).toBeVisible();

    await page.getByRole('tab', { name: 'Passe', exact: true }).click();
    const board = page.getByRole('group', { name: /Terrain de hockey/ });
    // Le geste doit tomber dans la fenêtre.
    await board.scrollIntoViewIfNeeded();
    const from = await centreOf(page, W1);
    const to = await centreOf(page, W3);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await page.mouse.up();

    await expect(page.getByText(toast)).toBeVisible();
    await expect(steps(page)).toHaveCount(2);
    // La flèche reste sur l'étape de la passe, qu'on voit encore ; le palet
    // change de mains à l'étape d'après.
    await expect(board.locator('path[marker-end]')).toHaveCount(1);
    await steps(page).nth(1).click();
    await expect(
      page.getByRole('button', { name: 'Palet, porté par Blanc 3' })
    ).toBeVisible();
    await expect(tokens(page, /^Blanc 3, au fond/)).toBeVisible();
  });
});

test.describe('@critical la passe, en mode simple', () => {
  test.use({
    storageState: {
      cookies: [],
      origins: [
        {
          origin: E2E_ORIGIN,
          localStorage: [
            {
              name: 'mister-uwh-tactic:mode',
              value: JSON.stringify('simple'),
            },
          ],
        },
      ],
    },
  });

  test('« Passe à… » part du fond, et le receveur plonge pour la recevoir', async ({
    page,
  }) => {
    await page.goto('/');
    await tokens(page, /^Blanc 1,/).click();
    const pass = page.getByRole('button', { name: 'Passe à…', exact: true });

    // En surface, puis au fond sans le palet : grisé, et il dit pourquoi.
    await expect(pass).toBeDisabled();
    await expect(page.getByText('Au fond pour passer')).toBeVisible();
    await page.getByRole('button', { name: 'Plonger', exact: true }).click();
    await expect(pass).toBeDisabled();
    await expect(page.getByText('Avec le palet pour passer')).toBeVisible();
    await page.getByRole('button', { name: 'Donner le palet' }).click();
    await expect(pass).toBeEnabled();

    await pass.click();
    await tokens(page, /^Blanc 3,/).click();
    await expect(page.getByText(toast)).toBeVisible();
    await expect(steps(page)).toHaveCount(2);
    await steps(page).nth(1).click();
    await expect(
      page.getByRole('button', { name: 'Palet, porté par Blanc 3' })
    ).toBeVisible();

    // Un seul geste à défaire : l'étape créée part avec la passe.
    await page.getByRole('button', { name: 'Annuler', exact: true }).click();
    await expect(steps(page)).toHaveCount(1);
  });
});
