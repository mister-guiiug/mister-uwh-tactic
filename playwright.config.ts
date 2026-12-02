import { defineConfig, devices } from '@playwright/test';
import { definePwaPlaywrightConfig } from '@mister-guiiug/dev-pwa-config/playwright-base';
import { E2E_ORIGIN, E2E_PORT } from './e2e/origin.ts';

/**
 * La fabrique du socle fournit la matrice de navigateurs, les reporters, le
 * gabarit de captures, `reducedMotion` et le serveur de test.
 *
 * `preview: true` : les e2e passent sur un BUILD de production, jamais sur le
 * serveur de développement. C'est le seul moyen d'exercer ce qui n'existe qu'à
 * la fin — service worker, minification, manifeste, repli 404.
 *
 * `VITE_BASE_PATH=/` neutralise le chemin GitHub Pages le temps du test, et le
 * port 4173 évite la collision avec un serveur de développement ; `E2E_PORT`
 * en choisit un autre (`e2e/origin.ts`).
 */
const base = definePwaPlaywrightConfig({
  devices,
  testMatch: /.*\.spec\.ts$/,
  preview: true,
  port: E2E_PORT,
  command: `node scripts/with-env.mjs VITE_POSTHOG_KEY=phc_e2e0000000000000000000000 VITE_BASE_PATH=/ -- vite build && node scripts/with-env.mjs VITE_BASE_PATH=/ -- vite preview --port ${E2E_PORT} --strictPort`,
});

/**
 * LA LANGUE DU NAVIGATEUR EST FIXÉE, sans quoi la suite est instable par
 * construction.
 *
 * `createI18n` choisit la locale initiale d'après `navigator.language` quand
 * rien n'est stocké. Playwright démarre en `en-US` : l'application s'ouvre donc
 * en anglais, et un test qui cherche « Nouvelle note » attend trente secondes
 * un champ nommé « New note ». Le diagnostic est trompeur, parce que le seul
 * test qui passait était celui qui ne lit qu'un titre identique dans les deux
 * langues.
 *
 * LE `use` EST FUSIONNÉ À LA MAIN, et pas passé par l'option `overrides` de la
 * fabrique : celle-ci REMPLACE la clé au lieu de la compléter, ce qui efface
 * le `baseURL` qu'elle vient de calculer — `page.goto('/')` sort alors en
 * « Cannot navigate to invalid URL ».
 */
// Clé de projet FACTICE pour le serveur e2e : sans elle, `ConsentBanner` ne
// rend rien et la garde de `entree.spec.ts` n’a rien à vérifier. Elle a la
// FORME d’une vraie (`phc_` + 25 caractères), sans quoi le socle la rejette et
// le bandeau reste muet. Le trafic vers PostHog est intercepté par la garde
// elle-même — rien ne sort, aucun projet réel n’est touché.
export default defineConfig({
  ...base,
  use: {
    ...(base.use as Record<string, unknown>),
    locale: 'fr-FR',
    /*
     * LA SUITE TESTE LE MODE COMPLET PAR DÉFAUT (ADR 0020). Sans choix, un
     * téléphone part en mode simple : les tests mobile-chrome verraient un
     * autre écran que ceux qu'ils décrivent. `e2e/mode-simple.spec.ts` teste
     * le mode simple, en le choisissant lui-même.
     *
     * ET SANS MODE RETENU, L'ACCUEIL DU PREMIER LANCEMENT (ADR 0047) SE POSE
     * AU-DESSUS DU TERRAIN : un mode retenu dit qu'un appareil a déjà eu le
     * sien. `e2e/premier-lancement.spec.ts` part d'un appareil vide.
     */
    storageState: {
      cookies: [],
      origins: [
        {
          origin: E2E_ORIGIN,
          localStorage: [
            {
              name: 'mister-uwh-tactic:mode',
              value: JSON.stringify('advanced'),
            },
          ],
        },
      ],
    },
  },
});
