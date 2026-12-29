import { redirigerSiMasters } from '../garde';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import AttenteCalcul from '../AttenteCalcul';
import NoteCotesUtilisees from '../NoteCotesUtilisees';
import EquipeFantasy, { type MembreVue } from './EquipeFantasy';
import PanneauFantasyGT from './PanneauFantasyGT';
import { loadEngineData, surfacePourElo } from '@/db/queries';
import {
  contexteFantasy,
  equipeEvalueeFigee,
  getFantasy,
  type Fantasy,
} from '@/db/fantasy';
import { chargerBlendProduction } from '@/db/cotesBlend';
import { eloEffectifResolu, type ElosResolus } from '@/db/elo';
import { compositionPour, LIBELLE_FAMILLE } from '@/lib/fantasy';
import { carte, lienBouton } from '@/app/ui';

export const dynamic = 'force-dynamic';

export default async function FantasyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await redirigerSiMasters(id);

  const engine = await loadEngineData(id);
  if (!engine) notFound();
  const { tournament, players, elos } = engine;
  const rounds = tournament.rounds ?? [];

  if (rounds.length === 0) {
    return (
      <div className="space-y-5">
        <p className="text-sm text-zinc-500">
          Aucun tour connu pour ce tournoi : rien à composer.
        </p>
      </div>
    );
  }

  // Un tournoi porte UN tableau, d'un seul circuit (`tournament.tour`) : la
  // page ne propose donc jamais qu'une équipe. Les tableaux masculin et
  // féminin d'un même événement sont deux tournois distincts en base, jamais
  // fusionnés — c'est déjà la structure du reste de l'app.
  //
  // L'équipe se compose une fois pour toutes avant le coup d'envoi : les
  // espérances partent du tirage et ignorent les résultats réels, à la
  // différence des écrans Picks et Prédictions qui suivent le tour courant
  // (cf. db/fantasy.ts). L'écran affiche donc toujours la même équipe,
  // que le tournoi soit à venir, en cours ou terminé.
  //
  // Lue en cache, ou calculée ici même au premier affichage (moins d'une seconde).
  const [calculee, { coteUtilisables }] = await Promise.all([
    getFantasy(engine).catch((e: Error) => {
      console.error(`Fantasy (${id}) :`, e.message);
      return null;
    }),
    // Traçabilité du blend Elo/cotes (cf. db/cotesBlend.ts) : indépendante du
    // cache tn_fantasy, toujours à jour.
    chargerBlendProduction(id),
  ]);
  const fantasy: Fantasy =
    calculee ?? { ...contexteFantasy(tournament), tirage: rounds[0] ?? '', joueurs: {} };

  const paliers = compositionPour(fantasy.famille, tournament);

  // L'équipe optimale (sur les seules espérances, cf. ci-dessus) et ce que
  // cette MÊME équipe a marqué sur les résultats importés. Le second n'entre
  // jamais dans le choix du premier — c'est une mesure, pas un critère.
  // Le classement vient de tn_players.rank, complété par le rang publié par
  // Tennis Abstract quand la colonne est vide (cf. rowsToPlayers).
  const evaluation = await equipeEvalueeFigee(engine, fantasy);

  // Elo effectif (pondéré surface) : exactement celui que la simulation a
  // utilisé, affiché avec sa source comme dans l'écran Picks.
  const surfElo = surfacePourElo(tournament.surface);
  const effElo = (pid: string): number | null => {
    const e = elos[pid] as ElosResolus | undefined;
    return e ? Math.round(eloEffectifResolu(e, surfElo)) : null;
  };

  const vue: MembreVue[] = evaluation.membres.map((m) => {
    const pid = m.playerId;
    const p = pid ? players[pid] : undefined;
    const resolu = pid ? (elos[pid] as ElosResolus | undefined) : undefined;

    // Espérance et réel du même tour se lisent sur une seule ligne : on les
    // apparie ici, l'affichage n'a plus qu'à les mettre côte à côte. Un tour
    // non joué reste à null, pour ne pas le confondre avec un vrai zéro.
    const reelParTour = new Map(m.detailReel.map((l) => [l.round, l]));

    return {
      numero: m.palier.numero,
      libellePalier: m.palier.libelle,
      playerId: pid,
      nom: p?.name ?? pid,
      rang: p?.rank ?? null,
      pays: p?.country ?? null,
      elo: pid ? effElo(pid) : null,
      sourceElo: resolu?.source ?? 'defaut',
      taName: resolu?.taName ?? null,
      candidats: (resolu?.candidats ?? []).map(
        (c) =>
          `${c.nom} (${c.slug}${c.elo != null ? `, Elo ${Math.round(c.elo)}` : ''})`,
      ),
      eTotal: m.eTotal,
      reel: m.reel,
      detail: pid
        ? (fantasy.joueurs[pid]?.detail ?? []).map((l) => {
            const r = reelParTour.get(l.round);
            return { ...l, reel: r && r.joue ? r.pondere : null };
          })
        : [],
      eligibles: m.eligibles,
    };
  });

  const sansClassement = Object.keys(players).filter(
    (pid) => (players[pid]?.rank ?? null) === null,
  ).length;

  return (
    <div className="space-y-5">
      {/* Calcul en échec : on le dit, et l'écran réessaie de lui-même. */}
      {!calculee && <AttenteCalcul quoi="de l’équipe Fantasy" />}

      <EquipeFantasy equipe={vue} termine={evaluation.termine} />

      {calculee && (
        <Link href={`/tournoi/${id}/fantasy/scenario`} className={lienBouton}>
          Et si… ajuster les probabilités d&apos;un tour
        </Link>
      )}

      <PanneauFantasyGT tournamentId={id} />

      {/* Méthode sous la décision (DESIGN.md) : utile pour vérifier, jamais sur le chemin. */}
      <section className="space-y-2">
        <details className={`${carte} px-4 py-1`}>
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-zinc-700">
            Comment se compose l&apos;équipe
          </summary>
          <div className="space-y-2 pb-2 text-sm leading-relaxed text-zinc-700">
            <p>
              Équipe de{' '}
              <span className="font-medium text-zinc-700">
                {paliers.length} joueurs
              </span>{' '}
              ({LIBELLE_FAMILLE[fantasy.famille]}), un par palier de classement, sans
              doublon. Chaque joueur marque sur{' '}
              <span className="font-medium text-zinc-700">
                tous ses matchs du tournoi
              </span>
              , au barème habituel, pondéré par le multiplicateur du tour.
            </p>
            <p>
              Multiplicateurs :{' '}
              {rounds.map((r, i) => (
                <span key={r}>
                  {i > 0 && ' · '}
                  {r} ×{fantasy.bareme[i] ?? 1}
                </span>
              ))}
            </p>
            <p>
              Espérance{' '}
              <span className="font-medium text-zinc-700">
                a priori
              </span>{' '}
              : simulation Monte Carlo depuis le tirage ({fantasy.tirage || rounds[0]}
              ), tableau complet. L&apos;équipe se composant une seule fois avant le
              coup d&apos;envoi, aucun résultat réel n&apos;entre dans ce calcul — il
              est identique que le tournoi soit à venir, en cours ou terminé.
              {sansClassement > 0 && (
                <>
                  {' '}
                  {sansClassement} joueur(s) du tableau sans classement connu, donc
                  inéligibles à tout palier.
                </>
              )}
            </p>
          </div>
        </details>
        <NoteCotesUtilisees n={coteUtilisables} />
      </section>
    </div>
  );
}
