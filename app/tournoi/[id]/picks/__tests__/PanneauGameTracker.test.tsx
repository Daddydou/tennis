/**
 * Panneau Game Tracker posé sur le Dashboard : rien
 * n'est lu à l'ouverture, un tournoi non relié propose « Relier », et la
 * lecture qui suit la liaison n'envoie aucun pick.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const { lire, lier, envoyer } = vi.hoisted(() => ({ lire: vi.fn(), lier: vi.fn(), envoyer: vi.fn() }));
vi.mock('../gameTrackerActions', () => ({ lireGameTracker: lire, lierGameTracker: lier, envoyerGameTracker: envoyer }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

import PanneauGameTracker from '../PanneauGameTracker';

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

const bouton = () => screen.getByRole('button', { name: 'Synchroniser avec Game Tracker et Thomas' });

describe('PanneauGameTracker sur le Dashboard', () => {
  it('ne lit rien à l’ouverture', () => {
    render(<PanneauGameTracker tournamentId="t1" />);
    expect(bouton()).toBeTruthy();
    expect(lire).not.toHaveBeenCalled();
  });

  it('tournoi sans Bracket : ne parle que de Game Tracker, et synchronise avec envoi comme avant', async () => {
    lire.mockResolvedValueOnce({ ok: false, erreur: 'lu' });
    const { container } = render(<PanneauGameTracker tournamentId="t1" bracket={false} />);
    expect(container.textContent).not.toMatch(/bracket|Thomas/i);
    fireEvent.click(screen.getByRole('button', { name: 'Synchroniser avec Game Tracker' }));
    expect(await screen.findByText('lu')).toBeTruthy();
    expect(lire).toHaveBeenCalledWith('t1', { envoyer: true });
  });

  it('tournoi non relié : « Relier » pose le lien choisi puis relit sans envoyer', async () => {
    lire.mockResolvedValueOnce({
      ok: true,
      lie: false,
      message: 'Pas encore relié.',
      candidats: [{ id: 'gt-bris', nom: 'Brisbane', tour: 'WTA', statut: 'ouvert', suggere: true }],
    });
    lire.mockResolvedValueOnce({ ok: false, erreur: 'lecture suivante' });
    lier.mockResolvedValueOnce({ ok: true });

    render(<PanneauGameTracker tournamentId="t1" />);
    fireEvent.click(bouton());
    // Le bouton reste grisé tant que la lecture n'est pas finie.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Relier' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Relier' }));

    await waitFor(() => expect(lire).toHaveBeenCalledTimes(2));
    expect(lier).toHaveBeenCalledWith('t1', 'gt-bris');
    expect(lire.mock.calls[1]).toEqual(['t1']);
    expect(envoyer).not.toHaveBeenCalled();
    expect(await screen.findByText('lecture suivante')).toBeTruthy();
  });

  it('montre les joueurs acceptés par Game Tracker, sans ceux déjà pickés', async () => {
    const j = (position: number, nom: string, dejaPicke = false) => ({ position, prenom: null, nom, enAttente: false, dejaPicke });
    lire.mockResolvedValueOnce({
      ok: true,
      lie: true,
      etat: {
        tournoi: { id: 'g', nom: 'Brisbane', drawSize: 32, statut: 'UPCOMING' },
        classement: [],
        tourOuvert: {
          numero: 1,
          nom: '16ème de finale',
          lockAt: null,
          picksAttendus: 2,
          pool: { haut: [j(1, 'ZVEREV'), j(9, 'FRITZ', true)], bas: [j(27, 'BORGES')] },
          monPick: { haut: null, bas: null, etat: 'manquant' },
        },
      },
      preparation: { ok: false, raisons: ['U. Humbert (position 7) hors pool.'] },
      aVenir: [],
      listes: { lu: '2027-01-02T13:00:00.000Z', listes: [] },
      alignement: { ok: true, rounds: [], changements: [], avertissements: [] },
      resultatsRepris: [],
    });
    render(<PanneauGameTracker tournamentId="t1" />);
    fireEvent.click(bouton());
    const resume = await screen.findByText(/Joueurs que Game Tracker accepte pour ce tour \(1 \+ 1\)/);
    const liste = resume.closest('details')!.textContent;
    expect(liste).toContain('ZVEREV');
    expect(liste).toContain('BORGES');
    expect(liste).not.toContain('FRITZ');
  });
});
