'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { boutonSecondaire, noteInfo } from '@/app/ui';
import { importerMastersGT, listerMastersGT, type ResultatImportMasters, type TournoiMastersGT } from './actions';

/**
 * Carte « Masters / Next Gen depuis l'application de Thomas » (écran d'import) : liste les tournois à 8 joueurs
 * que Game Tracker propose, en montre un APERÇU (rien n'est écrit), puis les importe sur clic. Les choix de picks
 * se font dans l'application de Thomas ; ce bouton ne fait que les recopier chez nous (aucun envoi).
 */
export default function CarteMastersThomas() {
  const [enCours, demarrer] = useTransition();
  const [tournois, setTournois] = useState<TournoiMastersGT[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [debuts, setDebuts] = useState<Record<string, string>>({});
  const [retour, setRetour] = useState<Record<string, ResultatImportMasters>>({});

  const lister = () =>
    demarrer(async () => {
      const r = await listerMastersGT();
      if (r.ok) {
        setTournois(r.tournois);
        setErreur(null);
      } else {
        setErreur(r.erreur);
      }
    });

  const lancer = (t: TournoiMastersGT, apercu: boolean) =>
    demarrer(async () => {
      const r = await importerMastersGT(t.id, debuts[t.id] || null, apercu);
      setRetour((x) => ({ ...x, [t.id]: r }));
      if (r.ok && !apercu) {
        const l = await listerMastersGT();
        if (l.ok) setTournois(l.tournois);
      }
    });

  return (
    <section className="space-y-3 rounded-lg border border-zinc-200 p-4" data-testid="carte-masters-thomas">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-sm font-semibold">Masters / Next Gen depuis l&apos;application de Thomas</h2>
        <button type="button" onClick={lister} disabled={enCours} className={boutonSecondaire}>
          {enCours && !tournois ? 'Lecture…' : tournois ? 'Actualiser la liste' : 'Chercher les tournois'}
        </button>
      </div>
      <p className="text-xs text-zinc-600">Lecture seule : rien n&apos;est envoyé à Game Tracker. Tes choix se font dans l&apos;application de Thomas.</p>

      {erreur && (
        <p role="alert" className="text-sm text-red-700">
          {erreur}
        </p>
      )}

      {tournois && tournois.length === 0 && (
        <p className={noteInfo}>Game Tracker ne propose encore aucun tournoi à 8 joueurs. Reviens quand Thomas l&apos;aura créé.</p>
      )}

      {tournois?.map((t) => {
        const r = retour[t.id];
        return (
          <div key={t.id} className="space-y-2 border-t border-zinc-100 pt-3 text-sm">
            <p>
              <span className="font-medium">
                {t.nom} {t.annee}
              </span>{' '}
              <span className="text-xs text-zinc-600">
                ({t.tour}, {t.statut})
              </span>
              {t.interneId && (
                <>
                  {' '}
                  — déjà importé :{' '}
                  <Link href={`/tournoi/${t.interneId}`} className="underline">
                    ouvrir
                  </Link>
                </>
              )}
            </p>

            <div className="flex flex-wrap items-center gap-3">
              {!t.interneId && (
                <label className="flex items-center gap-2 text-xs text-zinc-700">
                  Date du premier match
                  <input
                    type="date"
                    value={debuts[t.id] ?? ''}
                    onChange={(e) => setDebuts((x) => ({ ...x, [t.id]: e.target.value }))}
                    className="min-h-11 rounded border border-zinc-300 px-2 text-sm"
                  />
                </label>
              )}
              <button type="button" onClick={() => lancer(t, true)} disabled={enCours} className={boutonSecondaire}>
                Aperçu
              </button>
              <button
                type="button"
                onClick={() => lancer(t, false)}
                disabled={enCours || (!t.interneId && !debuts[t.id])}
                className={boutonSecondaire}
              >
                {t.interneId ? 'Synchroniser' : 'Importer'}
              </button>
            </div>

            {r && !r.ok && (
              <div role="alert" className="text-sm text-red-700">
                <p>{r.erreur}</p>
                {r.details?.map((d) => (
                  <p key={d}>{d}</p>
                ))}
              </div>
            )}

            {r?.ok && (
              <div role="status" className="space-y-1 text-sm text-zinc-800">
                <p>
                  {r.resume.ecrit ? 'Fait' : 'Aperçu (rien d’écrit)'} : {r.resume.tournoiCree ? 'tournoi créé' : 'tournoi existant'}, {r.resume.matchsCrees} match
                  {r.resume.matchsCrees > 1 ? 's' : ''} créé{r.resume.matchsCrees > 1 ? 's' : ''}, {r.resume.matchsMisAJour} mis à jour,{' '}
                  {r.resume.matchsInchanges} inchangé{r.resume.matchsInchanges > 1 ? 's' : ''}.
                </p>
                <p className="text-xs text-zinc-600">
                  Groupe A : {r.resume.poules.A.join(', ')} · Groupe B : {r.resume.poules.B.join(', ')}
                </p>
                {r.resume.joueursCrees.length > 0 && (
                  <p className="text-xs text-zinc-600">
                    Joueurs {r.resume.ecrit ? 'ajoutés' : 'à ajouter'} : {r.resume.joueursCrees.join(', ')}.
                  </p>
                )}
                {r.resume.aliasPoses.length > 0 && (
                  <p className="text-xs text-zinc-600">
                    Homonymes {r.resume.ecrit ? 'départagés' : 'à départager'} : {r.resume.aliasPoses.join(', ')}.
                  </p>
                )}
                {r.resume.joursManquants.length > 0 && (
                  <p className={noteInfo}>
                    Duels pas encore connus chez Game Tracker : {r.resume.joursManquants.join(', ')}. Reviens synchroniser après la journée précédente.
                  </p>
                )}
                {r.lecture && !r.lecture.ok && <p className="text-red-700">Lecture des picks : {r.lecture.erreur}</p>}
                {r.lecture?.ok && (
                  <p className="text-xs text-zinc-600">
                    Picks recopiés : {r.lecture.alignement.ecrits} ajouté{r.lecture.alignement.ecrits > 1 ? 's' : ''} ou mis à jour, {r.lecture.alignement.supprimes} retiré
                    {r.lecture.alignement.supprimes > 1 ? 's' : ''}.
                  </p>
                )}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
