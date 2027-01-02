/**
 * Synchro d'un tournoi : l'API bracket de Thomas n'est interrogée que si le tournoi a un jeu Bracket
 * (lib/sansBracket.ts). Le reste (lecture, alignement) se fait dans les deux cas.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { bracketThomas, aligner } = vi.hoisted(() => ({ bracketThomas: vi.fn(), aligner: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/auth/garde', () => ({ sessionValide: async () => true }));
vi.mock('@/db/server', () => ({ supabaseAdmin: () => ({}) }));
vi.mock('@/db/anon', () => ({ supabaseAnon: () => ({}) }));
vi.mock('@/db/points', () => ({ recalculerPoints: vi.fn() }));
vi.mock('@/externe/thomasClient', () => ({ bracketThomas }));
vi.mock('@/db/gameTrackerAlignement', () => ({ alignerSurGameTracker: aligner }));
vi.mock('@/db/gameTrackerPicks', () => ({
  chargerContexteLocalGT: async () => ({ gtId: 'gt1', interne: {}, rounds: [], matchs: [], noms: new Map(), picks: [] }),
  ecrireLienGT: vi.fn(),
}));
vi.mock('@/externe/gameTrackerPicksClient', () => ({
  etatPicksGT: async () => ({ tournoi: { id: 'gt1', nom: 'T', drawSize: 32, statut: 'UPCOMING' }, classement: [], tours: [], tourOuvert: null, toursAVenir: [] }),
  listerTournoisPicks: vi.fn(),
  poserPicksGT: vi.fn(),
}));

import { lireGameTracker } from '../gameTrackerActions';
import { aUnBracket } from '@/lib/sansBracket';

const BRISBANE_ATP = 'd6a7f712-1cc0-4c61-a677-eceed2a304a8';
const AUTRE = '00000000-0000-4000-8000-000000000000';

beforeEach(() => {
  bracketThomas.mockReset().mockRejectedValue(new Error('HTTP 404'));
  aligner.mockReset().mockResolvedValue({ ok: true, rounds: [], changements: [], avertissements: [] });
});

describe('lireGameTracker et le jeu Bracket', () => {
  it('par défaut, un tournoi a un bracket', () => {
    expect(aUnBracket(AUTRE)).toBe(true);
    expect(aUnBracket(BRISBANE_ATP)).toBe(false);
  });

  it('sans Bracket : aligne les picks sans interroger le bracket de Thomas, donc sans message 404', async () => {
    const r = await lireGameTracker(BRISBANE_ATP);
    expect(r).toMatchObject({ ok: true, lie: true });
    expect(r.ok && r.lie ? r.thomas : 'x').toBeUndefined();
    expect(aligner).toHaveBeenCalledTimes(1);
    expect(bracketThomas).not.toHaveBeenCalled();
  });

  it('avec Bracket : l’interroge toujours', async () => {
    const r = await lireGameTracker(AUTRE);
    expect(bracketThomas).toHaveBeenCalledWith('gt1');
    expect(r.ok && r.lie ? r.thomas : null).toMatchObject({ ok: false });
  });
});
