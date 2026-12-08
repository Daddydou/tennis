/**
 * Carte « Masters / Next Gen depuis l'application de Thomas » (écran d'import) : rien au chargement,
 * liste sur clic, aperçu sans écriture, import seulement avec une date de premier match.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const lister = vi.fn();
const importer = vi.fn();
vi.mock('../actions', () => ({
  listerMastersGT: (...a: unknown[]) => lister(...a),
  importerMastersGT: (...a: unknown[]) => importer(...a),
}));

import CarteMastersThomas from '../CarteMastersThomas';

afterEach(() => {
  cleanup();
  lister.mockReset();
  importer.mockReset();
});

const nextGen = { id: 'ng26', nom: 'Next Gen ATP Finals', tour: 'ATP', annee: 2026, statut: 'UPCOMING', interneId: null };
const resume = (over: Record<string, unknown> = {}) => ({
  tournamentId: null,
  tournoiCree: true,
  matchsCrees: 15,
  matchsMisAJour: 0,
  matchsInchanges: 0,
  ecrit: false,
  gtId: 'ng26',
  nom: 'Next Gen ATP Finals 2026',
  nextGen: true,
  poules: { A: ['M. Landaluce', 'M. Kouame'], B: ['D. Blanch', 'P. Basile'] },
  duels: [],
  joursManquants: [],
  joueursCrees: ['J. Kumstat'],
  aliasPoses: ['D. Blanch → ATP:s210464'],
  ...over,
});

/** Large marge : toute la suite tourne en parallèle sur une machine chargée. */
const ATTENTE = { timeout: 5000 };

const chercher = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Chercher les tournois' }));
  await waitFor(() => expect(screen.getByText(/Next Gen ATP Finals 2026/)).toBeTruthy(), ATTENTE);
  // Les boutons restent grisés tant que la lecture est en cours : on attend qu'elle soit finie.
  await waitFor(() => expect((screen.getByRole('button', { name: 'Aperçu' }) as HTMLButtonElement).disabled).toBe(false), ATTENTE);
};

describe('CarteMastersThomas', () => {
  it('ne lit rien au chargement', () => {
    render(<CarteMastersThomas />);
    expect(lister).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Chercher les tournois' })).toBeTruthy();
  });

  it('dit quand Game Tracker ne propose encore rien', async () => {
    lister.mockResolvedValue({ ok: true, tournois: [] });
    render(<CarteMastersThomas />);
    fireEvent.click(screen.getByRole('button', { name: 'Chercher les tournois' }));
    await waitFor(() => expect(screen.getByText(/aucun tournoi à 8 joueurs/)).toBeTruthy());
  });

  it('l\'import exige une date, l\'aperçu non, et l\'aperçu annonce ce qui serait créé', async () => {
    lister.mockResolvedValue({ ok: true, tournois: [nextGen] });
    importer.mockResolvedValue({ ok: true, resume: resume(), tournamentId: null, lecture: null });
    render(<CarteMastersThomas />);
    await chercher();

    expect((screen.getByRole('button', { name: 'Importer' }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Aperçu' }));
    await waitFor(() => expect(screen.getByText(/Aperçu \(rien d.écrit\)/)).toBeTruthy(), ATTENTE);
    expect(importer).toHaveBeenCalledWith('ng26', null, true);
    expect(screen.getByText(/J\. Kumstat/)).toBeTruthy();
    expect(screen.getByText(/D\. Blanch → ATP:s210464/)).toBeTruthy();
  });

  it('importe avec la date choisie', async () => {
    lister.mockResolvedValue({ ok: true, tournois: [nextGen] });
    importer.mockResolvedValue({ ok: true, resume: resume({ ecrit: true, tournamentId: 't1' }), tournamentId: 't1', lecture: null });
    const { container } = render(<CarteMastersThomas />);
    await chercher();

    fireEvent.change(container.querySelector('input[type="date"]') as HTMLInputElement, { target: { value: '2026-12-09' } });
    fireEvent.click(screen.getByRole('button', { name: 'Importer' }));
    await waitFor(() => expect(importer).toHaveBeenCalledWith('ng26', '2026-12-09', false));
  });

  it('un tournoi déjà importé propose « Synchroniser » sans date', async () => {
    lister.mockResolvedValue({ ok: true, tournois: [{ ...nextGen, interneId: 't1' }] });
    render(<CarteMastersThomas />);
    await chercher();
    await waitFor(() => expect((screen.getByRole('button', { name: 'Synchroniser' }) as HTMLButtonElement).disabled).toBe(false), ATTENTE);
  });

  it('affiche les erreurs de l\'import', async () => {
    lister.mockResolvedValue({ ok: true, tournois: [nextGen] });
    importer.mockResolvedValue({ ok: false, erreur: 'Import impossible.', details: ['Joueur introuvable : X'] });
    render(<CarteMastersThomas />);
    await chercher();
    fireEvent.click(screen.getByRole('button', { name: 'Aperçu' }));
    await waitFor(() => expect(screen.getByText(/Joueur introuvable/)).toBeTruthy());
  });
});
