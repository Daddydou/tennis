/**
 * IMPORT D'UN MASTERS / NEXT GEN depuis l'application de Thomas (Game Tracker), en ligne de commande.
 * Même travail que la carte de l'écran Import (db/importMastersGT.ts) : crée les joueurs manquants des
 * Next Gen, l'alias Elo de D. Blanch, le tournoi et ses matchs. Lecture seule chez Game Tracker.
 *
 *   npm run import:masters-gt -- --liste                                          (tournois à 8 joueurs)
 *   npm run import:masters-gt -- --tournoi=<id> --debut=AAAA-MM-JJ                (aperçu, rien n'est écrit)
 *   npm run import:masters-gt -- --tournoi=<id> --debut=AAAA-MM-JJ --ecrire       (écrit)
 *
 * Idempotent : relancer ne duplique rien et ne touche jamais un résultat. Les clés ne sont jamais affichées.
 */
import { createClient } from '@supabase/supabase-js';
import { importerMastersDepuisGT } from '../db/importMastersGT.ts';
import { lirePicksBrutGT, listerTournoisPicks } from '../externe/gameTrackerPicksClient.ts';

const arg = (nom: string) => process.argv.find((a) => a.startsWith(`--${nom}=`))?.split('=')[1];
const ecrire = process.argv.includes('--ecrire');

if (process.argv.includes('--liste')) {
  const tous = (await listerTournoisPicks()).filter((t) => t.drawSize === 8);
  if (!tous.length) console.log('Aucun tournoi à 8 joueurs chez Game Tracker.');
  for (const t of tous) console.log(`${t.id}  ${t.nom} ${t.annee} (${t.tour}, ${t.statut}, tour ouvert : ${t.tourOuvert?.nom ?? 'aucun'})`);
  process.exit(0);
}

const gtId = arg('tournoi');
const debut = arg('debut') ?? null;
if (!gtId) {
  console.error('Usage : npm run import:masters-gt -- --liste | --tournoi=<id> --debut=AAAA-MM-JJ [--ecrire]');
  process.exit(1);
}
if (debut !== null && !/^\d{4}-\d{2}-\d{2}$/.test(debut)) {
  console.error('--debut doit être une date AAAA-MM-JJ.');
  process.exit(1);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const cleService = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !cleService) {
  console.error('NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont nécessaires (--env-file).');
  process.exit(1);
}

const picks = await lirePicksBrutGT(gtId);
const sb = createClient(url, cleService, { auth: { persistSession: false, autoRefreshToken: false } });
const r = await importerMastersDepuisGT(sb, picks, debut, ecrire);
if (!r.ok) {
  console.error('Import impossible :');
  for (const e of r.erreurs) console.error(`  - ${e}`);
  process.exit(1);
}
const x = r.resume;
console.log(`${x.nom} (Next Gen : ${x.nextGen ? 'oui' : 'non'}) - ${ecrire ? 'ÉCRIT' : 'APERÇU (rien d\'écrit)'}`);
console.log(`  Groupe A : ${x.poules.A.join(', ')}`);
console.log(`  Groupe B : ${x.poules.B.join(', ')}`);
for (const d of x.duels) console.log(`  ${d}`);
console.log(`  Tournoi ${x.tournoiCree ? 'à créer/créé' : 'existant'} ; matchs : ${x.matchsCrees} créés, ${x.matchsMisAJour} mis à jour, ${x.matchsInchanges} inchangés.`);
if (x.joueursCrees.length) console.log(`  Joueurs ${ecrire ? 'ajoutés' : 'à ajouter'} : ${x.joueursCrees.join(', ')}`);
if (x.aliasPoses.length) console.log(`  Alias Elo ${ecrire ? 'posés' : 'à poser'} : ${x.aliasPoses.join(', ')}`);
if (x.joursManquants.length) console.log(`  Duels pas encore connus : ${x.joursManquants.join(', ')} (relancer après la journée précédente).`);
if (x.tournamentId) console.log(`  Identifiant interne : ${x.tournamentId}`);
