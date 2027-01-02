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
    fireEvent.click(await screen.findByRole('button', { name: 'Relier' }));

    await waitFor(() => expect(lire).toHaveBeenCalledTimes(2));
    expect(lier).toHaveBeenCalledWith('t1', 'gt-bris');
    expect(lire.mock.calls[1]).toEqual(['t1']);
    expect(envoyer).not.toHaveBeenCalled();
    expect(await screen.findByText('lecture suivante')).toBeTruthy();
  });
});
