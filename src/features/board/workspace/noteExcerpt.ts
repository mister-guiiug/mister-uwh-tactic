/**
 * LE DÉBUT D'UNE CONSIGNE, pour la poignée du panneau (ADR 0046) : une
 * ligne, coupée à un mot. La feuille de style coupe encore ce que l'écran ne
 * loge pas ; ce qui se voit reste le début de ce que la page contient, et
 * donc du nom du bouton (WCAG 2.5.3).
 */
export function noteExcerpt(note: string, max = 80): string {
  const line = note.trim().replace(/\s+/g, ' ');
  if (line.length <= max) return line;
  const cut = line.slice(0, max);
  const space = cut.lastIndexOf(' ');
  const kept = space > max / 2 ? cut.slice(0, space) : cut;
  return `${kept.replace(/[\s.,;:!?…-]+$/, '')}…`;
}
