import Link from 'next/link';
import { carte, zoneTactile } from '@/app/ui';

/** Onglet Picks : le panneau Game Tracker est sur le Dashboard, on n'en garde ici que le chemin. */
export default function LienGameTracker({ tournamentId }: { tournamentId: string }) {
  return (
    <p className={`${carte} flex flex-wrap items-center gap-x-2 px-4 py-1 text-sm text-zinc-600`}>
      Lire Game Tracker ou y envoyer tes picks :
      <Link href={`/tournoi/${tournamentId}#game-tracker`} className={`${zoneTactile} font-medium underline underline-offset-2`}>
        panneau Game Tracker du Dashboard
      </Link>
    </p>
  );
}
