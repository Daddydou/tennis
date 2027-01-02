/**
 * « Tous les joueurs » suit la liste de Game Tracker (Vitest + RTL, jsdom) :
 * les joueurs refusés sont cachés par défaut et jamais pickables, et un pick
 * se valide, se remplace et se retire depuis ce tableau.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import TableauJoueurs, { type LigneTableau } from '../../plan/TableauJoueurs';
import { FournisseurPoolGT, useDefinirListesGT, useListesGT } from '../PoolGameTracker';
import type { PoolLocalGT } from '@/lib/gameTrackerPicks';

afterEach(cleanup);

const ligne = (idx: number, id: string, nom: string): LigneTableau => ({
  idx,
  id,
  nom,
  rang: null,
  elo: 1500,
  sourceElo: 'ta',
  taName: null,
  candidatsElo: [],
  moitie: 'top',
  adversaires: [],
    resultat: null,
    enCours: null,
  parTour: { R16: { e: 1, presence: 1, sigma: 0.5 }, QF: { e: 1, presence: 0.5, sigma: 0.5 } },
  utilise: false,
  prisPar: [],
  insight: null,
});

const POOL: PoolLocalGT = {
  roundLocal: 'R16',
  parJoueur: {
    p1: { enAttente: false, dejaPicke: false },
    p2: { enAttente: true, dejaPicke: false },
    p3: { enAttente: false, dejaPicke: true },
  },
};


const INFOS = (joueur: number | null, etat: 'valide' | 'plan' | 'vide') => new Map([['R16|top', { joueur, etat }]]);

function ecran(opts: Partial<Parameters<typeof TableauJoueurs>[0]> = {}) {
  const gestes = { onValider: vi.fn(), onRetirer: vi.fn(), onCellule: vi.fn() };
  render(
    <TableauJoueurs
      lignes={[ligne(0, 'p1', 'Alex Adams'), ligne(1, 'p2', 'Ben Baker'), ligne(2, 'p3', 'Carl Clark'), ligne(3, 'p4', 'Dan Davis')]}
      rounds={['R16', 'QF']}
      premierTourLibre="R16"
      tourCourant="R16"
      cleDeCellule={(_idx, round) => `${round}|top`}
      infoSlots={INFOS(null, 'vide')}
      listes={[POOL]}
      validable
      {...gestes}
      {...opts}
    />,
  );
  return gestes;
}
const montrerTout = () => fireEvent.click(screen.getByLabelText('Montrer ceux refusés par Game Tracker'));

describe('liste de Game Tracker dans « Tous les joueurs »', () => {
  it('cache par défaut les joueurs hors liste (p4) ou déjà pickés chez eux (p3)', () => {
    ecran();
    expect(screen.getByText('Alex Adams')).toBeTruthy();
    expect(screen.getByText('Ben Baker')).toBeTruthy();
    expect(screen.queryByText('Carl Clark')).toBeNull();
    expect(screen.queryByText('Dan Davis')).toBeNull();
  });

  it('si on les montre, ils sont marqués et impossibles à picker à ce tour', () => {
    ecran();
    montrerTout();
    expect(screen.getAllByText('hors pool GT')).toHaveLength(1);
    expect(screen.getAllByText('déjà pické GT')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Valider Dan Davis' })).toBeNull();
    expect(screen.getAllByTitle(/^R16 :/).filter((c) => !(c as HTMLButtonElement).disabled)).toHaveLength(2);
  });

  it('sans liste lue pour ce tour : aucun filtre, aucun repère', () => {
    ecran({ listes: [{ ...POOL, roundLocal: 'QF' }] });
    expect(screen.getByText('Dan Davis')).toBeTruthy();
    expect(screen.queryByText('hors pool GT')).toBeNull();
  });
});

describe('picker depuis « Tous les joueurs »', () => {
  it('« Valider » pose le joueur sur le tour à picker', () => {
    const { onValider } = ecran();
    fireEvent.click(screen.getByRole('button', { name: 'Valider Ben Baker' }));
    expect(onValider).toHaveBeenCalledWith(1, 'R16');
  });

  it('côté déjà validé : « Remplacer » pour les autres, retrait en deux temps pour lui', () => {
    const { onRetirer } = ecran({ infoSlots: INFOS(0, 'valide') });
    expect(screen.getByRole('button', { name: 'Remplacer par Ben Baker' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retirer' }));
    expect(onRetirer).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Oui, retirer' }));
    expect(onRetirer).toHaveBeenCalledWith(0, 'R16');
  });

  it('tour pas encore validable : on réserve, on ne valide pas', () => {
    const { onCellule, onValider } = ecran({ validable: false });
    fireEvent.click(screen.getByRole('button', { name: 'Réserver Alex Adams' }));
    expect(onCellule).toHaveBeenCalledWith(0, 'R16');
    expect(onValider).not.toHaveBeenCalled();
  });
});

describe('mémoire de la dernière liste lue', () => {
  it('survit à un rechargement, séparément pour chaque tournoi', () => {
    const dans = (id: string) => ({ wrapper: ({ children }: { children: React.ReactNode }) => <FournisseurPoolGT tournamentId={id}>{children}</FournisseurPoolGT> });
    const ecrire = renderHook(() => useDefinirListesGT(), dans('t1'));
    const lecteur = renderHook(() => useListesGT(), dans('t1'));
    expect(lecteur.result.current).toBeNull();
    act(() => ecrire.result.current({ lu: '2027-01-02T13:00:00.000Z', listes: [POOL] }));
    expect(lecteur.result.current?.listes).toEqual([POOL]);
    expect(renderHook(() => useListesGT(), dans('t1')).result.current?.listes).toEqual([POOL]);
    expect(renderHook(() => useListesGT(), dans('t2')).result.current).toBeNull();
  });
});
