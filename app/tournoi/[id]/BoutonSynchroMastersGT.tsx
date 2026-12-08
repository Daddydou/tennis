'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { boutonSecondaire, noteInfo } from '@/app/ui';
import { synchroniserMastersGT } from '@/app/import/masters/actions';
import type { ResultatImportMasters } from '@/app/import/masters/actions';

/**
 * « Synchroniser avec Thomas » depuis le Dashboard d'un Masters / Next Gen : relit Game Tracker, ajoute les
 * duels des journées suivantes dès qu'ils sont connus (jamais de résultat touché), puis recopie les picks.
 * LECTURE SEULE côté Game Tracker. Les choix se font dans l'application de Thomas.
 */
export default function BoutonSynchroMastersGT({ tournamentId }: { tournamentId: string }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [retour, setRetour] = useState<ResultatImportMasters | null>(null);

  const synchroniser = () =>
    demarrer(async () => {
      const r = await synchroniserMastersGT(tournamentId);
      setRetour(r);
      if (r.ok) router.refresh();
    });

  return (
    <div className="space-y-2" data-testid="synchro-masters-gt">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={synchroniser} disabled={enCours} className={boutonSecondaire}>
          {enCours ? 'Synchronisation…' : 'Synchroniser avec Thomas'}
        </button>
        <span className="text-xs text-zinc-600">duels + picks de l&apos;application de Thomas ; rien n&apos;est envoyé</span>
      </div>

      {retour && !retour.ok && (
        <div role="alert" className="text-sm text-red-700">
          <p>{retour.erreur}</p>
          {retour.details?.map((d) => (
            <p key={d}>{d}</p>
          ))}
        </div>
      )}

      {retour?.ok && (
        <div role="status" className="space-y-1 text-sm text-zinc-800">
          <p>
            {retour.resume.matchsCrees} duel{retour.resume.matchsCrees > 1 ? 's' : ''} ajouté{retour.resume.matchsCrees > 1 ? 's' : ''}, {retour.resume.matchsMisAJour} mis à jour,{' '}
            {retour.resume.matchsInchanges} inchangé{retour.resume.matchsInchanges > 1 ? 's' : ''}.
          </p>
          {retour.resume.joursManquants.length > 0 && (
            <p className={noteInfo}>Pas encore chez Game Tracker : duels {retour.resume.joursManquants.join(', ')}.</p>
          )}
          {retour.lecture?.ok && (
            <p className="text-xs text-zinc-600">
              Picks recopiés : {retour.lecture.alignement.ecrits} ajouté{retour.lecture.alignement.ecrits > 1 ? 's' : ''} ou mis à jour, {retour.lecture.alignement.supprimes} retiré
              {retour.lecture.alignement.supprimes > 1 ? 's' : ''}.
            </p>
          )}
          {retour.lecture && !retour.lecture.ok && <p className="text-red-700">Lecture des picks : {retour.lecture.erreur}</p>}
        </div>
      )}
    </div>
  );
}
