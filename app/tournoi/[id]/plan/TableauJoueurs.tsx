'use client';

import { useMemo, useState } from 'react';
import BadgeSourceElo, { classeElo } from '../BadgeSourceElo';
import InsightBadge from '../picks/InsightBadge';
import InsightDetail from '../picks/InsightDetail';
import { boutonDanger, boutonPrimaire, boutonSecondaire, carte, pilleSelecteur } from '@/app/ui';
import type { PoolLocalGT } from '@/lib/gameTrackerPicks';
import { accepteGT, dansListe } from '@/lib/listesGT';
import type { AdversaireTour, CelluleTour, LigneTableau } from '@/lib/planGrandTableau';

/**
 * LE GRAND TABLEAU — les joueurs encore en course pour le TOUR QU'ON VA PICKER,
 * avec ce qu'il faut pour décider : Elo, adversaire à ce tour (connu, ou les
 * deux adversaires possibles tant que le duel voisin n'est pas joué), puis les
 * points espérés à CE tour et aux suivants. Une case de tour se clique : elle
 * pose (ou retire) ce joueur sur le pick correspondant, et le plan se recalcule
 * tout de suite.
 */

// Les types de lignes vivent avec la logique, dans lib/planGrandTableau.ts.
export type { AdversaireTour, CelluleTour, LigneTableau };

export type EtatSlot = 'valide' | 'choisi' | 'plan' | 'vide';

export interface InfoSlot {
  joueur: number | null;
  etat: EtatSlot;
}

type Tri = 'tour' | 'elo' | 'rang' | 'tableau';

const f1 = (x: number) => x.toFixed(1);
const pct = (x: number) => `${Math.round(x * 100)}`;

export default function TableauJoueurs({
  lignes,
  rounds,
  premierTourLibre,
  tourCourant,
  cleDeCellule,
  infoSlots,
  onCellule,
  listes = [],
  validable = false,
  pending = false,
  erreur = null,
  onValider,
  onRetirer,
}: {
  lignes: LigneTableau[];
  /** Tours affichés (du tour courant à la finale). */
  rounds: string[];
  /** Tour du prochain pick à poser (sert au tri par défaut et aux repères Game Tracker). */
  premierTourLibre: string | null;
  /** Tour du pick (colonnes adversaire, écart, victoire et points du match). */
  tourCourant: string;
  cleDeCellule: (idx: number, round: string) => string | null;
  infoSlots: Map<string, InfoSlot>;
  onCellule: (idx: number, round: string) => void;
  /**
   * Joueurs acceptés par Game Tracker, par tour : ils décrivent MON compte,
   * donc vide sur la vue d'un autre participant.
   */
  listes?: PoolLocalGT[];
  /** Le tour du pick se valide maintenant (sinon on ne peut que réserver). */
  validable?: boolean;
  pending?: boolean;
  /** Dernier refus, rappelé ici : le bouton est loin du message du haut de l'écran. */
  erreur?: string | null;
  onValider?: (idx: number, round: string) => void;
  onRetirer?: (idx: number, round: string) => void;
}) {
  const [tri, setTri] = useState<Tri>('tour');
  // Détail des insights (résumé + faits sourcés) d'un joueur, ouvert à la demande.
  const [infoOuverte, setInfoOuverte] = useState<string | null>(null);
  const [moitie, setMoitie] = useState<'tous' | 'top' | 'bottom'>('tous');
  const [masquerUtilises, setMasquerUtilises] = useState(false);
  const poolActif = listes.find((l) => l.roundLocal === premierTourLibre) ?? null;
  // Par défaut, on ne montre que les joueurs que Game Tracker accepte pour ce tour.
  const [montrerRefuses, setMontrerRefuses] = useState(false);
  const [aRetirer, setARetirer] = useState<string | null>(null);
  const tourTri = premierTourLibre ?? rounds[0];

  const affichees = useMemo(() => {
    const filtrees = lignes.filter(
      (l) =>
        (moitie === 'tous' || l.moitie === moitie) &&
        !(masquerUtilises && l.utilise) &&
        (montrerRefuses || l.utilise || !poolActif || accepteGT([poolActif], l.id, poolActif.roundLocal)),
    );
    const cle: Record<Tri, (l: LigneTableau) => number> = {
      tour: (l) => -(l.parTour[tourTri]?.e ?? 0),
      elo: (l) => -l.elo,
      rang: (l) => l.rang ?? 9999,
      tableau: (l) => l.idx,
    };
    return [...filtrees].sort((a, b) => cle[tri](a) - cle[tri](b) || a.idx - b.idx);
  }, [lignes, moitie, masquerUtilises, montrerRefuses, poolActif, tri, tourTri]);

  /** Le geste du tour à picker, sous le nom du joueur (colonne toujours visible au téléphone). */
  function boutonPick(l: LigneTableau) {
    const round = premierTourLibre;
    const cle = round ? cleDeCellule(l.idx, round) : null;
    if (!round || !cle || !onValider || !onRetirer) return null;
    const slot = infoSlots.get(cle);
    const surLui = slot?.joueur === l.idx ? slot.etat : null;
    if (surLui === 'valide') {
      return aRetirer === l.id ? (
        <div className="mt-1 flex flex-wrap gap-1">
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              setARetirer(null);
              onRetirer(l.idx, round);
            }}
            className={boutonDanger}
          >
            Oui, retirer
          </button>
          <button type="button" onClick={() => setARetirer(null)} className={boutonSecondaire}>
            Garder
          </button>
        </div>
      ) : (
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-medium text-emerald-700">
          ✓ validé
          <button type="button" disabled={pending} onClick={() => setARetirer(l.id)} className={boutonDanger}>
            Retirer
          </button>
        </div>
      );
    }
    if (l.utilise || !((l.parTour[round]?.presence ?? 0) > 0) || !accepteGT(listes, l.id, round)) return null;
    if (!validable) {
      return (
        <button
          type="button"
          onClick={() => onCellule(l.idx, round)}
          aria-label={`${surLui === 'choisi' ? 'Annuler la réservation de' : 'Réserver'} ${l.nom}`}
          className={`mt-1 ${surLui === 'choisi' ? boutonDanger : boutonSecondaire}`}
        >
          {surLui === 'choisi' ? 'Annuler' : 'Réserver'}
        </button>
      );
    }
    const remplace = slot?.etat === 'valide';
    return (
      <button
        type="button"
        disabled={pending}
        onClick={() => onValider(l.idx, round)}
        aria-label={`${remplace ? 'Remplacer par' : 'Valider'} ${l.nom}`}
        className={`mt-1 ${surLui ? boutonPrimaire : boutonSecondaire}`}
      >
        {remplace ? 'Remplacer' : 'Valider'}
      </button>
    );
  }

  return (
    <section className="space-y-2" aria-label="Tous les joueurs en lice">
      <div className="flex flex-wrap items-center gap-1.5">
        <h2 className="mr-2 text-sm font-semibold">Tous les joueurs</h2>
        {(
          [
            ['tous', 'Tous'],
            ['top', 'Moitié haute'],
            ['bottom', 'Moitié basse'],
          ] as const
        ).map(([v, label]) => (
          <button key={v} type="button" onClick={() => setMoitie(v)} className={pilleSelecteur(moitie === v)}>
            {label}
          </button>
        ))}
        <label className="ml-auto flex min-h-11 items-center gap-2 text-xs text-zinc-600">
          <input
            type="checkbox"
            checked={masquerUtilises}
            onChange={(e) => setMasquerUtilises(e.target.checked)}
            className="size-4 accent-blue-600"
          />
          Masquer ceux déjà pickés
        </label>
        {poolActif && (
          <label className="flex min-h-11 items-center gap-2 text-xs text-zinc-600">
            <input
              type="checkbox"
              checked={montrerRefuses}
              onChange={(e) => setMontrerRefuses(e.target.checked)}
              className="size-4 accent-blue-600"
            />
            Montrer ceux refusés par Game Tracker
          </label>
        )}
        <label className="flex min-h-11 items-center gap-2 text-xs text-zinc-600">
          Trier par
          <select
            value={tri}
            onChange={(e) => setTri(e.target.value as Tri)}
            className="min-h-11 rounded-xl bg-zinc-100 px-2 text-sm text-zinc-900"
          >
            <option value="tour">Points espérés {tourTri}</option>
            <option value="elo">Elo</option>
            <option value="rang">Classement</option>
            <option value="tableau">Ordre du tableau</option>
          </select>
        </label>
      </div>

      {erreur && (
        <p role="alert" className="text-sm text-red-700">
          {erreur}
        </p>
      )}

      <div className={`${carte} overflow-x-auto`}>
        <table className="w-full min-w-[980px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-zinc-100 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
              <th className="sticky left-0 z-10 bg-surface px-3 py-2">Joueur</th>
              <th className="px-2 py-2 text-right">Elo</th>
              <th className="px-2 py-2" title="Adversaire à ce tour : connu, ou les adversaires possibles tant que le duel voisin n'est pas joué">
                Adversaire {tourCourant}
              </th>
              <th className="px-2 py-2 text-right" title="Écart d'Elo, joueur − adversaire (seulement si l'adversaire est connu)">
                Écart
              </th>
              <th className="px-2 py-2 text-right" title="Chance de gagner le duel (seulement si l'adversaire est connu)">
                Victoire
              </th>
              <th className="px-2 py-2 text-right" title="Points projetés du duel, pour chaque adversaire possible (réels s'il est joué)">
                Pts du match {tourCourant}
              </th>
              {rounds.map((r) => (
                <th
                  key={r}
                  className={`border-l border-zinc-100 px-2 py-2 text-center ${r === premierTourLibre ? 'bg-zinc-100 font-semibold text-zinc-900' : ''}`}
                  title="Points espérés si pické à ce tour (et chance d'être encore en lice)"
                >
                  {r}
                </th>
              ))}
              <th className="border-l border-zinc-100 px-2 py-2">Déjà pris par</th>
            </tr>
          </thead>
          <tbody>
            {affichees.map((l) => {
              const etatGT = poolActif?.parJoueur[l.id];
              const horsPool = !!poolActif && !dansListe([poolActif], l.id, poolActif.roundLocal);
              // Adversaire connu = un seul candidat ; sinon on liste les possibles, sans écart ni %.
              const connu = l.adversaires.length === 1 ? l.adversaires[0] : null;
              const ecart = connu ? Math.round(l.elo - connu.elo) : null;
              return (
                <tr key={l.idx} className={`border-b border-zinc-50 last:border-0 ${l.utilise ? 'bg-zinc-50' : 'bg-surface'}`}>
                  <td className="sticky left-0 z-10 bg-inherit px-3 py-2 align-top">
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <span
                        className={`font-semibold ${
                          l.resultat === 'gagne'
                            ? 'text-emerald-700'
                            : l.resultat === 'perdu'
                              ? 'text-zinc-500 line-through decoration-zinc-300'
                              : l.utilise
                                ? 'text-zinc-500'
                                : ''
                        }`}
                      >
                        {l.nom}
                      </span>
                      {l.rang ? <span className="text-xs text-zinc-500">#{l.rang}</span> : null}
                      <InsightBadge insight={l.insight} />
                      {l.insight && (
                        <button
                          type="button"
                          onClick={() => setInfoOuverte((o) => (o === l.id ? null : l.id))}
                          aria-expanded={infoOuverte === l.id}
                          aria-label={`Infos sur ${l.nom}`}
                          title="Infos joueur"
                          className="-my-2.5 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-800"
                        >
                          <span className="flex size-5 items-center justify-center rounded-full border border-current text-xs font-semibold leading-none">
                            i
                          </span>
                        </button>
                      )}
                      {horsPool && (
                        <span
                          className="rounded bg-amber-100 px-1 text-xs font-medium text-amber-800"
                          title="Pas dans ton pool Game Tracker pour ce tour : l'envoi serait refusé."
                        >
                          hors pool GT
                        </span>
                      )}
                      {etatGT?.dejaPicke && (
                        <span
                          className="rounded bg-red-100 px-1 text-xs font-medium text-red-800"
                          title="Déjà pické chez Game Tracker à un autre tour : l'envoi serait refusé."
                        >
                          déjà pické GT
                        </span>
                      )}
                      {etatGT?.enAttente && (
                        <span
                          className="rounded-md bg-zinc-100 px-1.5 text-xs font-medium text-zinc-700"
                          title="Son match du tour précédent n'est pas joué : s'il le perd, Game Tracker redirigera le pick."
                        >
                          en attente
                        </span>
                      )}
                      {l.utilise && <span className="text-xs italic text-zinc-500">déjà pické</span>}
                    </div>
                    {boutonPick(l)}
                    {l.enCours && (
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {l.enCours.round} :{' '}
                        {l.enCours.resultat === 'gagne'
                          ? 'gagné'
                          : l.enCours.resultat === 'perdu'
                            ? 'perdu'
                            : l.enCours.contre
                              ? `à jouer contre ${l.enCours.contre}`
                              : 'à jouer'}
                      </p>
                    )}
                    {infoOuverte === l.id && l.insight && (
                      <div className="mt-1.5 max-w-xs overflow-hidden rounded-lg">
                        <InsightDetail insight={l.insight} />
                      </div>
                    )}
                  </td>

                  <td className="px-2 py-2 text-right align-top">
                    <span
                      className={`font-mono tabular-nums ${classeElo(l.sourceElo)}`}
                      title="Elo effectif utilisé par le calcul (pondéré surface)"
                    >
                      {Math.round(l.elo)}
                    </span>
                    <div className="flex justify-end">
                      <BadgeSourceElo source={l.sourceElo} taName={l.taName} candidats={l.candidatsElo} nom={l.nom} />
                    </div>
                  </td>

                  <td className="px-2 py-2 align-top text-xs">
                    {l.adversaires.length === 0 ? (
                      <span className="text-zinc-500">à venir</span>
                    ) : (
                      <ul className="space-y-0.5">
                        {l.adversaires.map((a) => (
                          <li key={a.nom}>
                            <span className={connu && l.resultat === 'perdu' ? 'font-semibold text-emerald-700' : 'text-adversaire'}>
                              {connu
                                ? l.resultat === 'gagne'
                                  ? 'a battu '
                                  : l.resultat === 'perdu'
                                    ? 'battu par '
                                    : 'vs '
                                : ''}
                              {a.nom}
                            </span>
                            <span className="ml-1 text-zinc-500">
                              {a.rang ? `#${a.rang} · ` : ''}
                              <span className="font-mono tabular-nums">{Math.round(a.elo)}</span>
                            </span>
                          </li>
                        ))}
                        {!connu && <li className="text-zinc-500">selon le vainqueur du duel voisin</li>}
                      </ul>
                    )}
                  </td>

                  <td
                    className={`px-2 py-2 text-right align-top font-mono text-xs tabular-nums ${
                      ecart === null ? 'text-zinc-300' : ecart > 0 ? 'text-emerald-700' : ecart < 0 ? 'text-red-600' : 'text-zinc-500'
                    }`}
                  >
                    {ecart === null ? '—' : `${ecart > 0 ? '+' : ''}${ecart}`}
                  </td>

                  <td className="px-2 py-2 text-right align-top font-mono text-xs tabular-nums">
                    {!connu ? '—' : l.resultat ? (l.resultat === 'gagne' ? '✓' : '✗') : `${pct(connu.pVictoire)} %`}
                  </td>

                  <td className="px-2 py-2 text-right align-top font-mono text-xs font-semibold tabular-nums">
                    {l.adversaires.length === 0 ? (
                      '—'
                    ) : (
                      <ul className="space-y-0.5">
                        {l.adversaires.map((a) => (
                          <li key={a.nom} className="text-juste" title={connu ? undefined : `si adversaire : ${a.nom}`}>
                            {f1(a.points)}
                            {connu && l.resultat && <span className="ml-0.5 text-xs font-normal text-zinc-500">réel</span>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>

                  {rounds.map((r) => {
                    const c = l.parTour[r];
                    const cle = cleDeCellule(l.idx, r);
                    const slot = cle ? infoSlots.get(cle) : undefined;
                    const surCeJoueur = slot?.joueur === l.idx;
                    const etat = surCeJoueur ? slot?.etat : undefined;
                    const cliquable = !!cle && !!c && c.presence > 0 && !l.utilise && slot?.etat !== 'valide' && accepteGT(listes, l.id, r);
                    const classes =
                      etat === 'valide'
                        ? 'bg-emerald-100 text-emerald-900 ring-1 ring-emerald-400'
                        : etat === 'choisi'
                          ? 'bg-zinc-900 text-encre'
                          : etat === 'plan'
                            ? 'bg-surface text-zinc-900 shadow-sm ring-1 ring-zinc-400'
                            : cliquable
                              ? 'hover:bg-zinc-100'
                              : 'text-zinc-300';
                    return (
                      <td key={r} className="border-l border-zinc-100 p-0.5 align-top">
                        {c && c.presence > 0 ? (
                          <button
                            type="button"
                            disabled={!cliquable}
                            onClick={() => onCellule(l.idx, r)}
                            title={`${r} : ${f1(c.e)} pts espérés (± ${f1(c.sigma)}) · ${pct(c.presence)} % d'être en lice${
                              cliquable ? ' — clique pour le poser sur ce pick' : ''
                            }`}
                            className={`flex min-h-11 w-full min-w-14 flex-col items-center justify-center rounded-lg px-1 py-1 transition active:scale-[0.97] disabled:cursor-default ${classes}`}
                          >
                            <span className="font-mono text-sm font-semibold tabular-nums">{f1(c.e)}</span>
                            <span className={`text-xs ${etat === 'choisi' ? 'text-zinc-300' : 'text-zinc-500'}`}>
                              {pct(c.presence)} %
                            </span>
                          </button>
                        ) : (
                          <span className="flex min-h-11 items-center justify-center text-zinc-200">·</span>
                        )}
                      </td>
                    );
                  })}

                  <td className="border-l border-zinc-100 px-2 py-2 align-top text-xs text-zinc-500">
                    {l.prisPar.map((p) => `${p.nom} (${p.round})`).join(', ')}
                  </td>
                </tr>
              );
            })}
            {affichees.length === 0 && (
              <tr>
                <td colSpan={7 + rounds.length} className="px-3 py-4 text-sm text-zinc-500">
                  Aucun joueur à afficher.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-zinc-500">
        Chaque case de tour : points espérés si tu piques ce joueur à ce tour (en petit, sa chance d&apos;être encore en
        lice). Noir = ton choix, contour = le plan, vert = validé. Tant que le duel voisin n&apos;est pas joué, les
        deux adversaires possibles sont listés (sans écart ni % de victoire), avec les points du match pour chacun, dans le
        même ordre.
      </p>
    </section>
  );
}
