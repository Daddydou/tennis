'use client';

import { useState } from 'react';
import BadgeSourceElo, { classeElo } from '../BadgeSourceElo';
import type { SourceElo } from '@/db/elo';

/** Contribution d'un tour à l'espérance d'un joueur. */
export interface LigneTourVue {
  round: string;
  multiplicateur: number;
  /** P(dispute ce tour), depuis le tirage. */
  pReach: number;
  points: number;
  pondere: number;
  /** Points réels marqués à ce tour, pondérés. null si le match n'est pas joué. */
  reel: number | null;
  /**
   * Tour passé sur exemption. La ligne n'est alors pas une espérance : le bye
   * vaut une victoire 6/4 6/4, acquise dès le tirage — d'où une présence à
   * 100 % et des points identiques en espéré et en réel.
   */
  bye?: boolean;
}

export interface MembreVue {
  /** Numéro du palier, tel qu'affiché. */
  numero: number;
  libellePalier: string;
  /** null quand aucun joueur éligible n'est disponible pour ce palier. */
  playerId: string | null;
  nom: string | null;
  rang: number | null;
  pays: string | null;
  elo: number | null;
  sourceElo: SourceElo;
  taName: string | null;
  candidats: string[];
  /** Espérance a priori, celle qui a servi à composer l'équipe. */
  eTotal: number;
  /** Points réellement marqués à ce stade par ce joueur. */
  reel: number;
  detail: LigneTourVue[];
  /** Joueurs du tableau éligibles à ce palier. */
  eligibles: number;
}

function pourcent(p: number): string {
  if (p <= 0) return '0 %';
  if (p >= 0.995) return '100 %';
  return `${(p * 100).toFixed(p < 0.1 ? 1 : 0)} %`;
}

/**
 * Espérance des seuls tours DÉJÀ JOUÉS : c'est à elle qu'on compare le réel
 * en cours de tournoi. Comparé à l'espérance du tournoi entier, un réel
 * forcément partiel s'affichait en rouge dès le premier jour, avant même le
 * moindre match.
 */
function attenduJoue(detail: LigneTourVue[]): number {
  return detail.reduce((s, l) => s + (l.reel === null ? 0 : l.pondere), 0);
}

/** Vert au-dessus de l'espérance, rouge en dessous — au-delà d'un écart de 5 %. */
function classeEcart(reel: number, attendu: number): string {
  if (attendu <= 0) return 'text-zinc-500';
  const r = reel / attendu;
  if (r >= 1.05) return 'text-emerald-700';
  if (r <= 0.95) return 'text-red-700';
  return 'text-zinc-700';
}

/** Ventilation tour par tour : espérance a priori face aux points marqués. */
function DetailJoueur({ detail }: { detail: LigneTourVue[] }) {
  if (detail.length === 0) {
    return (
      <p className="px-3 py-2 text-xs text-zinc-500">
        Aucune ventilation disponible.
      </p>
    );
  }

  const totalAttendu = detail.reduce((s, l) => s + l.pondere, 0);
  const totalReel = detail.reduce((s, l) => s + (l.reel ?? 0), 0);

  return (
    <div className="overflow-x-auto px-3 py-2">
      <table className="w-full text-xs">
        <thead>
          <tr className="text-left uppercase tracking-wide text-zinc-500">
            <th className="py-1 pr-3 font-medium">Tour</th>
            <th className="py-1 pr-3 text-right font-medium">Présence</th>
            <th className="py-1 pr-3 text-right font-medium">Points</th>
            <th className="py-1 pr-3 text-right font-medium">Multiplicateur</th>
            <th className="py-1 pr-3 text-right font-medium">Espéré</th>
            <th className="py-1 pr-3 text-right font-medium">Réel</th>
          </tr>
        </thead>
        <tbody>
          {detail.map((l) => (
            <tr
              key={l.round}
              className="border-t border-zinc-100"
            >
              <td className="py-1 pr-3">
                {l.round}
                {l.bye && (
                  <span
                    className="ml-1.5 rounded-md bg-zinc-100 px-1.5 text-xs font-medium text-zinc-700"
                    title="Exempté : au Fantasy, un bye vaut une victoire 6/4 6/4, soit 15 points avant multiplicateur. Acquis dès le tirage, donc sans aléa."
                  >
                    bye
                  </span>
                )}
              </td>
              <td className="py-1 pr-3 text-right tabular-nums text-zinc-500">
                {pourcent(l.pReach)}
              </td>
              <td className="py-1 pr-3 text-right font-mono tabular-nums">
                {l.points.toFixed(2)}
              </td>
              <td className="py-1 pr-3 text-right font-mono tabular-nums text-zinc-500">
                ×{l.multiplicateur}
              </td>
              <td className="py-1 pr-3 text-right font-mono tabular-nums">
                {l.pondere.toFixed(2)}
              </td>
              <td
                className={`py-1 pr-3 text-right font-mono font-medium tabular-nums ${
                  l.reel === null ? 'text-zinc-500' : classeEcart(l.reel, l.pondere)
                }`}
                title={
                  l.reel === null
                    ? 'Match pas encore joué.'
                    : 'Points réellement marqués à ce tour, multiplicateur compris.'
                }
              >
                {l.reel === null ? '—' : l.reel.toFixed(2)}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-zinc-300">
            <td colSpan={4} className="py-1 pr-3 text-right text-zinc-500">
              Total
            </td>
            <td className="py-1 pr-3 text-right font-mono font-semibold tabular-nums">
              {totalAttendu.toFixed(2)}
            </td>
            <td
              className={`py-1 pr-3 text-right font-mono font-semibold tabular-nums ${classeEcart(
                totalReel,
                attenduJoue(detail),
              )}`}
            >
              {totalReel.toFixed(2)}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function LignePalier({ m }: { m: MembreVue }) {
  const [ouvert, setOuvert] = useState(false);
  const cliquable = m.playerId !== null;

  return (
    <>
      <tr
        onClick={cliquable ? () => setOuvert((o) => !o) : undefined}
        className={`border-b border-zinc-100 ${
          cliquable
            ? 'cursor-pointer hover:bg-zinc-50'
            : ''
        }`}
      >
        <td className="py-2 pr-2 whitespace-nowrap sm:pr-3">
          <span className="text-zinc-500 max-sm:hidden">{m.numero}.</span>{' '}
          <span className="text-xs text-zinc-500">{m.libellePalier}</span>
        </td>
        <td className="py-2 pr-3">
          {m.playerId === null ? (
            <span className="text-amber-700">
              Aucun joueur éligible
            </span>
          ) : (
            <span className="font-medium">
              <span className="mr-1 inline-block w-3 text-zinc-500">
                {ouvert ? '▾' : '▸'}
              </span>
              {m.nom}
              {m.pays && (
                <span className="ml-1.5 text-xs text-zinc-500">{m.pays}</span>
              )}
            </span>
          )}
        </td>
        <td className="py-2 pr-3 text-right tabular-nums text-zinc-500">
          {m.rang ?? '—'}
        </td>
        <td
          className={`py-2 pr-3 text-right font-mono tabular-nums max-sm:hidden ${classeElo(
            m.sourceElo,
          )}`}
          title="Elo effectif utilisé par la simulation (pondéré surface)"
        >
          {m.elo ?? '—'}
        </td>
        <td className="py-2 pr-3 max-sm:hidden">
          {m.playerId && (
            <span className="flex justify-end">
              <BadgeSourceElo
                source={m.sourceElo}
                taName={m.taName}
                candidats={m.candidats}
                nom={m.nom ?? undefined}
              />
            </span>
          )}
        </td>
        <td className="py-2 pr-3 text-right font-mono font-medium tabular-nums">
          {m.playerId ? m.eTotal.toFixed(1) : '—'}
        </td>
        {/* Aucun match joué : « à jouer », pas un 0.0 qu'on confondrait avec
            une élimination sans point. */}
        {m.playerId && m.detail.every((l) => l.reel === null) ? (
          <td className="py-2 pr-3 text-right text-xs text-zinc-500">à jouer</td>
        ) : (
          <td
            className={`py-2 pr-3 text-right font-mono font-medium tabular-nums ${
              m.playerId ? classeEcart(m.reel, attenduJoue(m.detail)) : 'text-zinc-500'
            }`}
          >
            {m.playerId ? m.reel.toFixed(1) : '—'}
          </td>
        )}
      </tr>

      {ouvert && m.playerId && (
        <tr className="border-b border-zinc-100 bg-zinc-50/60">
          <td colSpan={7} className="p-0">
            <DetailJoueur detail={m.detail} />
          </td>
        </tr>
      )}
    </>
  );
}

export default function EquipeFantasy({
  equipe,
  termine,
}: {
  equipe: MembreVue[];
  /** Tous les matchs du tableau sont joués : le score réel est définitif. */
  termine: boolean;
}) {
  const total = equipe.reduce((s, m) => s + (m.playerId ? m.eTotal : 0), 0);
  const totalReel = equipe.reduce((s, m) => s + (m.playerId ? m.reel : 0), 0);
  // Comparaison couleur sur les seuls tours joués (cf. attenduJoue).
  const totalAttenduJoue = equipe.reduce((s, m) => s + (m.playerId ? attenduJoue(m.detail) : 0), 0);
  const manquants = equipe.filter((m) => m.playerId === null);
  const ecart = total > 0 ? totalReel / total - 1 : 0;

  return (
    <div className="space-y-3">
      {manquants.length > 0 && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {manquants.length} palier(s) n&apos;ont pas pu être pourvus :{' '}
          {manquants.map((m) => `« ${m.libellePalier} »`).join(', ')}. Le tableau
          ne contient pas assez de joueurs classés dans cette fourchette — sur un
          petit tableau, ou quand des classements manquent, l&apos;équipe est
          forcément incomplète.
        </p>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-zinc-200 text-left text-xs uppercase tracking-wide text-zinc-500">
              <th className="py-2 pr-3 font-medium">Palier</th>
              <th className="py-2 pr-3 font-medium">Joueur</th>
              <th className="py-2 pr-3 text-right font-medium">Rang</th>
              <th className="py-2 pr-3 text-right font-medium max-sm:hidden">Elo</th>
              <th className="py-2 pr-3 text-right font-medium max-sm:hidden">Source</th>
              <th
                className="py-2 pr-3 text-right font-medium"
                title="Espérance a priori, depuis le tirage. C'est elle qui a composé l'équipe."
              >
                Espéré
              </th>
              <th
                className="py-2 pr-3 text-right font-medium"
                title="Points réellement marqués par cette même équipe, sur les résultats importés."
              >
                Réel
              </th>
            </tr>
          </thead>
          <tbody>
            {equipe.map((m) => (
              <LignePalier key={m.numero} m={m} />
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-zinc-300">
              {/* Deux colonnes de moins au téléphone (Elo, Source). */}
              <td colSpan={3} className="py-2 pr-3 text-right text-zinc-500 sm:hidden">
                Total
              </td>
              <td colSpan={5} className="py-2 pr-3 text-right text-zinc-500 max-sm:hidden">
                Total de l&apos;équipe
              </td>
              <td className="py-2 pr-3 text-right font-mono text-base font-semibold tabular-nums">
                {total.toFixed(1)}
              </td>
              <td
                className={`py-2 pr-3 text-right font-mono text-base font-semibold tabular-nums ${classeEcart(
                  totalReel,
                  totalAttenduJoue,
                )}`}
              >
                {totalReel.toFixed(1)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <p className="text-xs text-zinc-500">
        <span className="font-medium text-zinc-700">
          Espéré
        </span>{' '}
        est l&apos;espérance a priori qui a composé l&apos;équipe ;{' '}
        <span className="font-medium text-zinc-700">
          Réel
        </span>{' '}
        est ce que cette <em>même</em> équipe, figée, a marqué sur les résultats
        importés — jamais une recomposition. Clique sur un joueur pour voir la
        ventilation tour par tour.
      </p>

      {total > 0 && (
        <p className="text-xs text-zinc-500">
          {termine ? (
            <>
              Tournoi terminé : score définitif de{' '}
              <span className="font-medium text-zinc-700">
                {totalReel.toFixed(1)}
              </span>{' '}
              pour {total.toFixed(1)} attendus, soit{' '}
              <span className={classeEcart(totalReel, total)}>
                {ecart >= 0 ? '+' : ''}
                {(ecart * 100).toFixed(0)} %
              </span>
              . Le couple est enregistré dans l&apos;historique.
            </>
          ) : (
            <>
              Tournoi en cours : le score réel est partiel et continuera de monter
              à chaque import. Il n&apos;est comparable à l&apos;espérance
              qu&apos;une fois la finale jouée.
            </>
          )}
        </p>
      )}
    </div>
  );
}
