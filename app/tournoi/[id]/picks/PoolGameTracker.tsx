'use client';

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import type { ListesGT } from '@/lib/listesGT';

/**
 * Les joueurs que Game Tracker accepte, lus par le panneau du Dashboard et
 * utilisés par l'onglet Picks pour ne proposer qu'eux. Rien n'est chargé tout
 * seul : la dernière liste LUE est gardée dans ce navigateur (elle survit à un
 * rechargement), datée, et remplacée à chaque clic sur « Synchroniser ».
 * Sans fournisseur ou sans lecture, rien n'est filtré.
 */

const Contexte = createContext<string | null>(null);
const EVENEMENT = 'tn-listes-gt';
const cleDe = (tournamentId: string) => `tn-listes-gt:${tournamentId}`;
/** Secours si le stockage du navigateur est refusé (navigation privée…) : garde la liste le temps de la visite. */
const memoire = new Map<string, string>();

function lireBrut(cle: string): string | null {
  try {
    return window.localStorage.getItem(cle) ?? memoire.get(cle) ?? null;
  } catch {
    return memoire.get(cle) ?? null;
  }
}

function abonner(prevenir: () => void) {
  window.addEventListener('storage', prevenir);
  window.addEventListener(EVENEMENT, prevenir);
  return () => {
    window.removeEventListener('storage', prevenir);
    window.removeEventListener(EVENEMENT, prevenir);
  };
}

export function FournisseurPoolGT({ tournamentId, children }: { tournamentId: string; children: ReactNode }) {
  return <Contexte.Provider value={tournamentId}>{children}</Contexte.Provider>;
}

/** Les dernières listes lues pour ce tournoi, ou null. */
export function useListesGT(): ListesGT | null {
  const id = useContext(Contexte);
  const brut = useSyncExternalStore(
    abonner,
    () => (id ? lireBrut(cleDe(id)) : null),
    () => null,
  );
  return useMemo(() => {
    if (!brut) return null;
    try {
      const v = JSON.parse(brut) as ListesGT;
      return typeof v.lu === 'string' && Array.isArray(v.listes) ? v : null;
    } catch {
      return null;
    }
  }, [brut]);
}

/** Pour le panneau : garder les listes qui viennent d'être lues. */
export function useDefinirListesGT(): (l: ListesGT) => void {
  const id = useContext(Contexte);
  return useCallback(
    (l: ListesGT) => {
      if (!id) return;
      const brut = JSON.stringify(l);
      memoire.set(cleDe(id), brut);
      try {
        window.localStorage.setItem(cleDe(id), brut);
      } catch {
        /* stockage refusé : la mémoire suffit pour cette visite */
      }
      window.dispatchEvent(new Event(EVENEMENT));
    },
    [id],
  );
}
