/**
 * LA CARTE SAIT-ELLE FAIRE LES EFFETS ? (ADR 0052)
 *
 * Un rendu LOGICIEL (SwiftShader, llvmpipe, le pilote de secours de Windows)
 * dessine la scène avec le processeur : les effets y coûtent des secondes par
 * image, et la vue se fige. C'est ce qu'a montré le navigateur des tests
 * e2e, qui rend toujours ainsi : quatre vues 3D en parallèle n'y rendaient
 * plus une image en 30 s. Un téléphone sans pilote graphique utilisable
 * ferait pareil.
 */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;

/** Le nom du moteur de rendu dit-il qu'il n'y a pas de carte graphique ? */
export function isSoftwareRenderer(name: string): boolean {
  return SOFTWARE.test(name);
}

/** Le nom du moteur de rendu, démasqué quand le navigateur le permet. */
export function rendererName(gl: WebGLRenderingContext): string {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return String(
    gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? ''
  );
}

/**
 * LES EFFETS FORCÉS, pour l'e2e : sans eux, le navigateur des tests ne
 * compilerait jamais leurs shaders. Aucune interface ne pose cette clé.
 */
export const FORCE_EFFECTS_KEY = 'mister-uwh-tactic:effets';

export function effectsForced(): boolean {
  try {
    return localStorage.getItem(FORCE_EFFECTS_KEY) === 'forces';
  } catch {
    return false;
  }
}
