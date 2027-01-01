'use client';

import { useState, useTransition } from 'react';
import { badge, badgeNeutre, boutonSecondaire, carte, champTexte, couleurPoints, Spinner } from '@/app/ui';
import type { CandidatVue, ChoixVue, EquipeVue, TournoiVue } from '@/lib/gameTrackerFantasy';
import { lireFantasyGT, type LectureFantasyGT } from './gameTrackerFantasyActions';

/**
 * Fantasy de Game Tracker, en LECTURE SEULE : le classement de l'événement, les
 * équipes, et (tant que le tournoi est ouvert) les joueurs que notre modèle
 * conseille tranche par tranche. L'équipe se compose chez Game Tracker.
 * Rien ne se charge à l'ouverture de la page : c'est le bouton qui interroge.
 */

const heureParis = (iso: string) =>
  new Date(iso).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' });

const nombre = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 1 });

const ETATS: Record<string, string> = {
  ouvert: 'ouvert',
  partiel: 'en partie verrouillé',
  verrouille: 'verrouillé',
  termine: 'terminé',
};

function Candidat({ c }: { c: CandidatVue }) {
  return (
    <>
      <span className="font-medium text-zinc-900">{c.nom}</span>
      {c.classement !== null && <span className="text-zinc-500"> n° {c.classement}</span>}
      {c.esperance !== null && <span className="tabular-nums text-zinc-700"> · {nombre(c.esperance)} pts espérés</span>}
    </>
  );
}

/** Un tournoi encore ouvert : mon choix par tranche, et les conseils de notre modèle. */
function AComposer({ t }: { t: TournoiVue }) {
  return (
    <section className="space-y-1.5">
      <h3 className="text-sm font-semibold">{t.nom}</h3>
      <p className="text-xs text-zinc-600">
        {t.lockAt ? `Équipe modifiable chez Game Tracker jusqu’au ${heureParis(t.lockAt)}.` : 'Équipe encore modifiable chez Game Tracker.'}
      </p>
      <ul className="divide-y divide-white/8">
        {t.tranches.map((tr) => (
          <li key={tr.id} className="space-y-0.5 py-2 text-sm">
            <p>
              <span className="text-xs text-zinc-500">{tr.libelle} : </span>
              {tr.monChoix ? <Candidat c={tr.monChoix} /> : <span className="text-amber-700">à choisir</span>}
            </p>
            {tr.conseils.length > 0 && (
              <p className="text-xs text-zinc-600">
                Conseillés :{' '}
                {tr.conseils.map((c, i) => (
                  <span key={c.nom}>
                    {i > 0 && ', '}
                    {c.nom} ({nombre(c.esperance ?? 0)})
                  </span>
                ))}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function LigneChoix({ c }: { c: ChoixVue }) {
  const joue = c.matchs.some((m) => m.resultat !== 'en_attente');
  return (
    <li className="space-y-0.5 py-2">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span>
          <span className="text-xs text-zinc-500">{c.libelleTranche} : </span>
          <span className="font-medium">{c.nom}</span>
          {c.elimine && <span className={`ml-1.5 ${badgeNeutre}`}>éliminé</span>}
        </span>
        <span className={`shrink-0 font-medium tabular-nums ${joue ? couleurPoints(c.points) : 'text-zinc-500'}`}>
          {joue ? `${nombre(c.points)} pts` : 'à jouer'}
        </span>
      </div>
      {c.choisiAuDepart && <p className="text-xs text-zinc-600">Remplace {c.choisiAuDepart}, choisi au départ.</p>}
      {c.matchs.map((m, i) => (
        <p key={`${m.tour}-${i}`} className="text-xs text-zinc-600">
          {m.tour} : {m.resultat === 'gagne' ? 'gagné' : m.resultat === 'perdu' ? 'perdu' : 'à jouer'}
          {m.score === 'BYE' ? ' (exempté)' : m.adversaire ? ` contre ${m.adversaire}` : ''}
          {m.score && m.score !== 'BYE' ? `, ${m.score}` : ''}
          {m.points !== null && m.resultat !== 'en_attente' && (
            <span className="tabular-nums">
              {' '}
              · {nombre(m.points)} pts
              {m.base !== null && m.multiplicateur !== null && ` (${nombre(m.base)} × ${m.multiplicateur.toLocaleString('fr-FR')})`}
            </span>
          )}
        </p>
      ))}
    </li>
  );
}

function Equipe({ e, tournois }: { e: EquipeVue; tournois: TournoiVue[] }) {
  const ouverts = tournois.some((t) => !t.verrouille);
  return (
    <details className="border-t border-white/8 first:border-t-0">
      <summary className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
        <span className="w-6 text-right tabular-nums text-zinc-500">{e.rang ?? '—'}</span>
        <span className="flex-1 font-medium">
          {e.pseudo}
          {e.moi && <span className={`ml-1.5 ${badge} bg-zinc-100 text-zinc-700`}>moi</span>}
        </span>
        <span className="font-semibold tabular-nums">{nombre(e.points)} pts</span>
      </summary>
      <div className="space-y-3 pb-3 pl-9">
        {tournois
          .map((t) => ({ t, choix: e.choix.filter((c) => c.tournoi === t.id) }))
          .filter((x) => x.choix.length > 0)
          .map(({ t, choix }) => (
            <div key={t.id}>
              <h4 className="text-xs font-semibold text-zinc-700">{t.nom}</h4>
              <ul className="divide-y divide-white/8">
                {choix.map((c) => (
                  <LigneChoix key={`${c.tournoi}-${c.tranche}`} c={c} />
                ))}
              </ul>
            </div>
          ))}
        {!e.moi && ouverts && (
          <p className="text-xs text-zinc-600">Ses choix des tournois encore ouverts restent cachés jusqu’au verrou.</p>
        )}
        {e.moi && e.choix.length === 0 && <p className="text-xs text-zinc-600">Aucun joueur choisi pour l’instant.</p>}
      </div>
    </details>
  );
}

export default function PanneauFantasyGT({ tournamentId }: { tournamentId: string }) {
  const [lecture, setLecture] = useState<LectureFantasyGT | null>(null);
  const [pending, startTransition] = useTransition();

  const lire = (evenementId?: string) =>
    startTransition(async () => {
      try {
        setLecture(await lireFantasyGT(tournamentId, evenementId));
      } catch {
        setLecture({ ok: false, erreur: 'La lecture n’a pas abouti. Vérifie ta connexion, puis réessaie.' });
      }
    });

  const vue = lecture?.ok ? lecture.vue : null;
  const ouverts = vue?.tournois.filter((t) => !t.verrouille) ?? [];

  return (
    <section className={`${carte} space-y-3 px-4 py-3`} aria-label="Fantasy Game Tracker">
      <div className="space-y-2">
        <h2 className="text-sm font-semibold">Fantasy Game Tracker</h2>
        <p className="text-xs text-zinc-600">
          Le classement et les équipes du jeu de Thomas, en lecture seule : ton équipe se compose chez Game Tracker.
        </p>
        <button type="button" onClick={() => lire(vue?.id)} disabled={pending} className={boutonSecondaire}>
          {pending && <Spinner />}
          {pending ? 'Lecture en cours' : vue ? 'Actualiser' : 'Lire la Fantasy Game Tracker'}
        </button>
        {lecture?.ok && (
          <p className="text-xs text-zinc-600">
            Lu chez Game Tracker le {heureParis(lecture.luA)}. Une lecture sert pendant 15 minutes au plus.
          </p>
        )}
      </div>

      {lecture && !lecture.ok && (
        <p role="alert" className="text-sm text-red-700">
          {lecture.erreur}
        </p>
      )}

      {lecture?.ok && lecture.evenements.length === 0 && (
        <p role="status" className="text-sm text-zinc-700">
          Aucun événement Fantasy tennis chez Game Tracker pour l’instant.
        </p>
      )}

      {lecture?.ok && lecture.evenements.length > 0 && (
        <>
          {!vue && (
            <p role="status" className="text-sm text-zinc-700">
              Ce tournoi n’a été retrouvé dans aucun événement Fantasy. Tu peux en ouvrir un dans la liste.
            </p>
          )}
          {vue && !vue.tournois.some((t) => t.notre) && (
            <p role="status" className="text-sm text-amber-700">
              Cet événement ne contient pas le tournoi de cette page.
            </p>
          )}
          <label className="block space-y-1 text-xs text-zinc-600">
            Événement
            <select
              value={vue?.id ?? ''}
              onChange={(e) => lire(e.target.value)}
              disabled={pending}
              className={`block w-full ${champTexte}`}
            >
              {!vue && (
                <option value="" disabled>
                  Choisir un événement
                </option>
              )}
              {lecture.evenements.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nom} ({ETATS[e.etat] ?? e.etat})
                </option>
              ))}
            </select>
          </label>
        </>
      )}

      {vue && (
        <>
          {ouverts.map((t) => (
            <AComposer key={t.id} t={t} />
          ))}
          <section>
            <h3 className="text-sm font-semibold">Classement</h3>
            {vue.equipes.length === 0 ? (
              <p className="py-2 text-sm text-zinc-700">Aucune équipe pour l’instant.</p>
            ) : (
              vue.equipes.map((e) => <Equipe key={e.userId} e={e} tournois={vue.tournois} />)
            )}
          </section>
        </>
      )}
    </section>
  );
}
