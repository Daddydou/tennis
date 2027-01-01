/** Panneau Fantasy Game Tracker : rien au chargement, puis classement et équipe à composer. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const lire = vi.hoisted(() => vi.fn());
vi.mock('../gameTrackerFantasyActions', () => ({ lireFantasyGT: lire }));
import PanneauFantasyGT from '../PanneauFantasyGT';

afterEach(() => { cleanup(); lire.mockReset(); });
const cliquer = () => userEvent.click(screen.getByRole('button', { name: 'Lire la Fantasy Game Tracker' }));

const VUE = {
  id: 'e1', nom: 'Lézatépé 500',
  tournois: [{
    id: 'gt1', nom: 'ATP 500 Bâle', lockAt: '2026-10-26T10:00:00.000Z', verrouille: false, notre: true,
    tranches: [
      { id: 'a', libelle: 'Top 20', monChoix: { nom: 'Taylor FRITZ', classement: 6, esperance: 40 }, conseils: [{ nom: 'Holger RUNE', classement: 12, esperance: 55.4 }] },
      { id: 'b', libelle: '71 et plus', monChoix: null, conseils: [] },
    ],
  }],
  equipes: [
    { rang: 1, userId: 'u1', pseudo: 'Daddy', moi: true, nomEquipe: null, points: 61, choix: [] },
    { rang: 2, userId: 'u2', pseudo: 'Laki', moi: false, nomEquipe: null, points: 12, choix: [] },
  ],
};

describe('PanneauFantasyGT', () => {
  it('n’interroge rien à l’ouverture', () => {
    render(<PanneauFantasyGT tournamentId="t" />);
    expect(lire).not.toHaveBeenCalled();
  });

  it('montre mes choix, les conseils, le classement ; une tranche vide est « à choisir »', async () => {
    lire.mockResolvedValue({ ok: true, luA: '2026-10-25T08:30:00.000Z', evenements: [{ id: 'e1', nom: 'Lézatépé 500', etat: 'ouvert' }], vue: VUE });
    render(<PanneauFantasyGT tournamentId="t" />);
    await cliquer();
    expect(await screen.findByText(/26\/10\/2026 11:00/)).toBeTruthy();
    expect(screen.getByText(/Holger RUNE \(55,4\)/)).toBeTruthy();
    expect(screen.getByText(/Lu chez Game Tracker le 25\/10\/2026 09:30/)).toBeTruthy();
    expect(screen.getByText('à choisir')).toBeTruthy();
    expect(screen.getByText('61 pts')).toBeTruthy();
    // L'équipe vide d'un autre n'est pas « vide » : elle est cachée.
    expect(screen.getByText(/restent cachés jusqu’au verrou/)).toBeTruthy();
  });

  it('affiche l’erreur donnée', async () => {
    lire.mockResolvedValue({ ok: false, erreur: 'droit manquant' });
    render(<PanneauFantasyGT tournamentId="t" />);
    await cliquer();
    expect((await screen.findByRole('alert')).textContent).toBe('droit manquant');
  });

  it('tournoi introuvable : choisir un événement relance la lecture', async () => {
    lire.mockResolvedValue({ ok: true, luA: '2026-10-25T08:30:00.000Z', evenements: [{ id: 'e1', nom: 'Lézatépé 500', etat: 'termine' }], vue: null });
    render(<PanneauFantasyGT tournamentId="t" />);
    await cliquer();
    await userEvent.selectOptions(await screen.findByLabelText('Événement'), 'e1');
    expect(lire).toHaveBeenLastCalledWith('t', 'e1');
  });
});
