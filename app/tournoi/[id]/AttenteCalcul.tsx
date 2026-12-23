'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { boutonSecondaire, Spinner } from '@/app/ui';

/** Intervalle entre deux relectures, et nombre de relectures avant d'abandonner (~1 min). */
const INTERVALLE_MS = 6000;
const ESSAIS_MAX = 10;

/**
 * Secours : la simulation se fait normalement pendant l'affichage (≈ 0,5 s).
 * Quand elle a échoué (base injoignable un instant, tour pas encore constitué),
 * on relit le rendu serveur toutes les 6 s au lieu de demander « recharge la
 * page » ; ce composant disparaît de lui-même dès que le calcul aboutit. Au
 * bout d'une minute, la main est rendue à l'utilisateur.
 */
export default function AttenteCalcul({ quoi }: { quoi: string }) {
  const router = useRouter();
  const [essais, setEssais] = useState(0);
  const abandon = essais >= ESSAIS_MAX;

  useEffect(() => {
    if (abandon) return;
    const t = setTimeout(() => {
      router.refresh();
      setEssais((n) => n + 1);
    }, INTERVALLE_MS);
    return () => clearTimeout(t);
  }, [essais, abandon, router]);

  if (abandon) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl bg-surface px-4 py-3 text-sm shadow-card">
        <span className="text-zinc-700">
          Le calcul {quoi} n&apos;a pas abouti en une minute (tableau très large, ou tour pas encore constitué).
        </span>
        <button type="button" onClick={() => setEssais(0)} className={boutonSecondaire}>
          Réessayer
        </button>
      </div>
    );
  }

  return (
    <p role="status" className="flex items-center gap-2.5 rounded-2xl bg-surface px-4 py-3 text-sm text-zinc-700 shadow-card">
      <Spinner className="text-accent" />
      Calcul {quoi} en cours… la page se complète d&apos;elle-même.
    </p>
  );
}
