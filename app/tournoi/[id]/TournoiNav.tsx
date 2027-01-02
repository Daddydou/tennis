'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { retenirOrigine } from '@/app/origineEntonnoir';
import { ONGLETS, ONGLETS_DAVIS, ONGLETS_MASTERS, ONGLETS_SANS_BRACKET, ongletDe, vueDe } from './onglets';

/**
 * Onglets du tournoi, rendus UNE fois par le layout du tournoi : ils restent
 * affichés pendant qu'un onglet se charge. L'onglet actif se déduit de l'URL.
 *
 * Façon frise du guide Dark : une ligne fine, chaque onglet un point avec son
 * nom au-dessus ; l'onglet actif est un point jaune qui rayonne. Quand
 * l'onglet a deux vues (Tableau | Résultats, Bracket : Le jeu | Prédictions),
 * elles pendent sous son point, reliées par un pointillé — une branche d'arbre.
 * Au téléphone, la frise défile horizontalement plutôt que de se tasser.
 */
export default function TournoiNav({
  id,
  masters = false,
  davis = false,
  bracket = true,
}: {
  id: string;
  masters?: boolean;
  davis?: boolean;
  /** false : ce tournoi n'a pas de jeu Bracket (lib/sansBracket.ts). */
  bracket?: boolean;
}) {
  const segment = usePathname().split('/')[3] ?? '';
  const onglets = masters ? ONGLETS_MASTERS : davis ? ONGLETS_DAVIS : bracket ? ONGLETS : ONGLETS_SANS_BRACKET;
  const active = ongletDe(segment, onglets);
  const vueActive = vueDe(segment);
  const colonnes = { gridTemplateColumns: `repeat(${onglets.length}, minmax(0, 1fr))` };
  const indexActif = onglets.findIndex((o) => o.key === active);
  const vues = onglets[indexActif]?.vues ?? [];
  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
      <nav aria-label="Onglets du tournoi" className="min-w-[21rem] sm:min-w-[30rem]">
        <ul className="relative grid" style={colonnes}>
          <li aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[2.6rem] h-px bg-white/30" />
          {onglets.map((o) => {
            const actif = o.key === active;
            return (
              <li key={o.key} className="flex justify-center">
                <Link
                  href={o.href(id)}
                  aria-current={actif ? 'page' : undefined}
                  // L'onglet s'ouvrira depuis son point (origineEntonnoir.ts).
                  onClick={(e) => {
                    if (actif) return;
                    const point = e.currentTarget.querySelector('[data-origine]');
                    if (point) retenirOrigine('onglet', point, true);
                  }}
                  className="group flex min-h-14 flex-col items-center gap-3 px-2 pt-2 transition active:scale-[0.97]"
                >
                  <span
                    className={`titre-espace whitespace-nowrap pl-[0.3em] text-[0.7rem] max-sm:pl-0 max-sm:text-[0.65rem] max-sm:tracking-[0.08em] ${
                      actif ? 'font-normal text-zinc-950' : 'text-zinc-600 group-hover:text-zinc-900'
                    }`}
                  >
                    {o.label}
                  </span>
                  {/* L'onglet qu'on vient d'ouvrir : son point éclot puis respire. */}
                  <span data-origine className={`flex size-3.5 items-center justify-center ${actif ? 'animate-eclore' : ''}`}>
                    <span
                      className={
                        actif
                          ? 'animate-halo size-3 rounded-full bg-accent shadow-[0_0_14px_3px_rgba(215,242,90,.45)]'
                          : 'size-1.5 rounded-full bg-zinc-600 transition group-hover:size-2.5 group-hover:bg-zinc-900'
                      }
                    />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {/* Les vues pendent sous le point de l'onglet actif (même colonne). */}
      {vues.length > 0 && (
        <div className="grid min-w-[21rem] sm:min-w-[30rem]" style={colonnes}>
          <nav
            key={onglets[indexActif]?.key}
            aria-label="Vues"
            className="animate-apparition flex flex-col items-center"
            style={{ gridColumnStart: indexActif + 1 }}
          >
            <span aria-hidden="true" className="h-3 border-l border-dotted border-white/45" />
            <div className="flex gap-1.5">
              {vues.map((v) => {
                const courante = vueActive === v.segment;
                return (
                  <Link
                    key={v.segment}
                    href={`/tournoi/${id}/${v.segment}`}
                    aria-current={courante ? 'page' : undefined}
                    onClick={(e) => {
                      if (!courante) retenirOrigine('onglet', e.currentTarget, true);
                    }}
                    className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-3 text-xs transition active:scale-[0.97] ${
                      courante ? 'text-zinc-950 ring-1 ring-white/55' : 'text-zinc-600 ring-1 ring-white/12 hover:text-zinc-900'
                    }`}
                  >
                    {v.label}
                  </Link>
                );
              })}
            </div>
          </nav>
        </div>
      )}
    </div>
  );
}
