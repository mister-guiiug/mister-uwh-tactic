/**
 * LE PORT DU SERVEUR D'E2E : 4173, ou `E2E_PORT`. Deux copies de travail du
 * dépôt sur le même poste lançaient leurs suites sur le même port — et
 * Playwright, qui réutilise un serveur déjà là, testait alors le build de
 * l'autre. Avec `E2E_PORT=4181 npx playwright test`, chacune a le sien.
 *
 * L'origine suit : l'état rangé d'avance (`storageState`) est rattaché à une
 * origine, et une origine au mauvais port ne pose rien, sans rien dire.
 */
export const E2E_PORT = Number(process.env.E2E_PORT) || 4173;
export const E2E_ORIGIN = `http://localhost:${E2E_PORT}`;
