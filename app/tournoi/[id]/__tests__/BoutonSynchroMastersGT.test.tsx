/**
 * Bouton « Synchroniser avec Thomas » du Dashboard d'un Masters / Next Gen : un clic = une synchronisation,
 * jamais au chargement ; montre ce qui a été ajouté et ce que Game Tracker ne donne pas encore.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const synchro = vi.fn();
const rafraichir = vi.fn();
vi.mock('@/app/import/masters/actions', () => ({ synchroniserMastersGT: (...a: unknown[]) => synchro(...a) }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: rafraichir }) }));

import BoutonSynchroMastersGT from '../BoutonSynchroMastersGT';

afterEach(() => {
  cleanup();
  synchro.mockReset();
  rafraichir.mockReset();
});

const resume = (over: Record<string, unknown> = {}) => ({
  tournamentId: 't1',
  tournoiCree: false,
  matchsCrees: 4,
  matchsMisAJour: 0,
  matchsInchanges: 11,
  ecrit: true,
  gtId: 'ng26',
  nom: 'Next Gen ATP Finals 2026',
  nextGen: true,
  poules: { A: [], B: [] },
  duels: [],
  joursManquants: [],
  joueursCrees: [],
  aliasPoses: [],
  ...over,
});

const bouton = () => screen.getByRole('button', { name: 'Synchroniser avec Thomas' });

describe('BoutonSynchroMastersGT', () => {
  it('ne synchronise rien tant qu\'on n\'appuie pas', () => {
    render(<BoutonSynchroMastersGT tournamentId="t1" />);
    expect(synchro).not.toHaveBeenCalled();
    expect(bouton()).toBeTruthy();
  });

  it('synchronise au clic, montre les duels ajoutés et les journées pas encore connues, puis rafraîchit', async () => {
    synchro.mockResolvedValue({
      ok: true,
      resume: resume({ joursManquants: ['J3'] }),
      tournamentId: 't1',
      lecture: { ok: true, tours: [], classement: [], alignement: { inconnus: [], ecrits: 2, supprimes: 1 }, remplacements: [] },
    });
    render(<BoutonSynchroMastersGT tournamentId="t1" />);
    fireEvent.click(bouton());
    await waitFor(() => expect(screen.getByText(/4 duels ajoutés/)).toBeTruthy());
    expect(synchro).toHaveBeenCalledWith('t1');
    expect(screen.getByText(/duels J3/)).toBeTruthy();
    expect(screen.getByText(/2 ajoutés ou mis à jour, 1 retiré/)).toBeTruthy();
    expect(rafraichir).toHaveBeenCalled();
  });

  it('affiche l\'erreur sans rafraîchir', async () => {
    synchro.mockResolvedValue({ ok: false, erreur: 'Ce tournoi n\'est pas relié à Game Tracker.' });
    render(<BoutonSynchroMastersGT tournamentId="t1" />);
    fireEvent.click(bouton());
    await waitFor(() => expect(screen.getByText(/pas relié/)).toBeTruthy());
    expect(rafraichir).not.toHaveBeenCalled();
  });
});
