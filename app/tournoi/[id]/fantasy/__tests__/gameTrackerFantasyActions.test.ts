/** Lecture de la Fantasy Game Tracker : session exigée, tournoi confirmé, nombre d'appels borné. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ session: true, lister: vi.fn(), detail: vi.fn(), fantasy: vi.fn() }));
vi.mock('@/auth/garde', () => ({ sessionValide: async () => m.session }));
vi.mock('@/db/anon', () => ({ supabaseAnon: () => ({}) }));
vi.mock('@/db/queries', () => ({ loadEngineData: async () => ({ tournament: {}, players: {} }) }));
vi.mock('@/db/fantasy', () => ({ getFantasy: m.fantasy }));
vi.mock('@/db/gameTrackerFantasy', () => ({
  chargerInterneFantasy: async () => ({ name: 'Bâle 2026', tour: 'ATP', lien: { id: 'gt1', nom: 'Bâle' }, premierTour: [], noms: new Map() }),
}));
vi.mock('@/externe/gameTrackerFantasyClient', () => ({ listerEvenementsFantasy: m.lister, detailEvenementFantasy: m.detail }));

import { lireFantasyGT } from '../gameTrackerFantasyActions';

const ID = '00000000-0000-0000-0000-000000000001';
const evt = (id: string) => ({ id, nom: id, etat: 'ouvert', joueursAChoisir: 4, aMonEquipe: false, tournois: [{ nom: 'Bâle', tour: 'ATP', type: null }] });
const detail = (id: string, tournoi: string) => ({
  evenement: { id, nom: id },
  tournois: [{ id: tournoi, nom: 'Bâle', tour: 'ATP', lockAt: null, verrouille: false, tranches: [] }],
  equipes: [],
});

beforeEach(() => {
  vi.clearAllMocks();
  m.session = true;
  m.lister.mockResolvedValue(['e1', 'e2', 'e3', 'e4', 'e5'].map(evt));
  m.fantasy.mockResolvedValue({ joueurs: {} });
});

describe('lireFantasyGT', () => {
  it('refuse sans session, sans rien appeler', async () => {
    m.session = false;
    expect(await lireFantasyGT(ID)).toEqual({ ok: false, erreur: 'Non authentifié.' });
    expect(m.lister).not.toHaveBeenCalled();
  });

  it('s’arrête à l’événement qui contient vraiment notre tournoi', async () => {
    m.detail.mockImplementation(async (id: string) => detail(id, id === 'e2' ? 'gt1' : 'vieux'));
    const r = await lireFantasyGT(ID);
    expect(r.ok && r.vue?.id).toBe('e2');
    expect(m.detail).toHaveBeenCalledTimes(2);
  });

  it('introuvable : trois essais au plus, la liste reste proposée', async () => {
    m.detail.mockImplementation(async (id: string) => detail(id, 'vieux'));
    const r = await lireFantasyGT(ID);
    expect(r).toMatchObject({ ok: true, vue: null });
    expect(r.ok && r.evenements).toHaveLength(5);
    expect(m.detail).toHaveBeenCalledTimes(3);
  });

  it('choix explicite : seulement un événement de la liste', async () => {
    m.detail.mockImplementation(async (id: string) => detail(id, 'vieux'));
    expect(await lireFantasyGT(ID, 'pirate')).toMatchObject({ ok: false });
    expect(m.detail).not.toHaveBeenCalled();
    const r = await lireFantasyGT(ID, 'e4');
    expect(r.ok && r.vue?.id).toBe('e4');
  });

  it('nos espérances en panne : le jeu s’affiche quand même', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    m.detail.mockResolvedValue(detail('e1', 'gt1'));
    m.fantasy.mockRejectedValue(new Error('calcul'));
    expect(await lireFantasyGT(ID)).toMatchObject({ ok: true, vue: { id: 'e1' } });
  });
});
