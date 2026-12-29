/** Lecture de la Fantasy Game Tracker : session exigée, tournoi confirmé, nombre d'appels borné. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ session: true, cache: new Map<string, unknown>(), lister: vi.fn(), detail: vi.fn(), fantasy: vi.fn() }));
// Cache de Next remplacé par une mémoire de test : même règle (clé = arguments), une erreur n'est pas gardée.
vi.mock('next/cache', () => ({
  unstable_cache: (f: (...a: unknown[]) => Promise<unknown>, cles: string[]) => async (...a: unknown[]) => {
    const cle = JSON.stringify([cles, a]);
    if (!m.cache.has(cle)) m.cache.set(cle, await f(...a));
    return m.cache.get(cle);
  },
}));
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
  m.cache.clear();
  vi.useFakeTimers({ now: new Date('2026-10-26T10:00:00Z'), toFake: ['Date'] });
  m.lister.mockResolvedValue(['e1', 'e2', 'e3', 'e4', 'e5'].map(evt));
  m.fantasy.mockResolvedValue({ joueurs: {} });
});

afterEach(() => vi.useRealTimers());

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
  it('copie de 15 minutes : reclics sans appel, puis vraie relecture', async () => {
    m.detail.mockResolvedValue(detail('e1', 'gt1'));
    await lireFantasyGT(ID);
    vi.setSystemTime(new Date('2026-10-26T10:14:00Z'));
    expect(await lireFantasyGT(ID)).toMatchObject({ luA: '2026-10-26T10:00:00.000Z' });
    expect([m.lister.mock.calls.length, m.detail.mock.calls.length]).toEqual([1, 1]);
    vi.setSystemTime(new Date('2026-10-26T10:15:00Z'));
    expect(await lireFantasyGT(ID)).toMatchObject({ luA: '2026-10-26T10:15:00.000Z' });
    expect([m.lister.mock.calls.length, m.detail.mock.calls.length]).toEqual([2, 2]);
  });

  it('une erreur n’est pas gardée en copie', async () => {
    m.lister.mockRejectedValueOnce(new Error('panne'));
    m.detail.mockResolvedValue(detail('e1', 'gt1'));
    expect(await lireFantasyGT(ID)).toEqual({ ok: false, erreur: 'panne' });
    expect(await lireFantasyGT(ID)).toMatchObject({ ok: true });
  });
});
