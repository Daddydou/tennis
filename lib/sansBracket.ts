/**
 * Tournois SANS jeu Bracket (module pur).
 *
 * Règle : tout tournoi a un bracket, sauf ceux listés ici (Thomas ne l'a pas ouvert chez lui). Pour eux, les
 * écrans ne montrent plus rien du Bracket et la synchro n'interroge plus son API bracket (elle répondrait 404).
 * Rien n'est supprimé en base : retirer une ligne remet le Bracket du tournoi.
 *
 * Clé = tn_tournaments.id, qui ne change pas quand on réimporte le tableau. Ne jamais se fier au nom :
 * Brisbane existe en ATP et en WTA, et revient chaque année.
 */
const SANS_BRACKET: ReadonlySet<string> = new Set([
  'd6a7f712-1cc0-4c61-a677-eceed2a304a8', // Brisbane 2027 (ATP 250)
  '4abc5ad0-b3a0-4af6-af4d-ddd57dcfd6af', // Brisbane 2027 (WTA 500)
  '71fc5fac-9cde-4a6c-a8a1-33a3040ac3aa', // Hong Kong 2027 (ATP 250)
  '5deb8cdc-ae4c-4f5a-b784-531e2c72a98e', // Auckland 2027 (WTA 250)
]);

export function aUnBracket(tournamentId: string): boolean {
  return !SANS_BRACKET.has(tournamentId);
}
