// @vitest-environment node
/** Client Fantasy de Game Tracker : GET avec Bearer, erreurs par `code`, clé jamais citée. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BASE_GT_FANTASY, detailEvenementFantasy, listerEvenementsFantasy } from '../gameTrackerFantasyClient';

const CLE = 'bk_live_cle-de-test-uniquement-0123456789';
beforeEach(() => vi.stubEnv('GAMETRACKER_PICKS_KEY', CLE));
afterEach(() => vi.unstubAllEnvs());

const repondre = (corps: unknown, status = 200, headers: Record<string, string> = {}) =>
  vi.fn<typeof fetch>(async () => new Response(JSON.stringify(corps), { status, headers }));
const echec = (p: Promise<unknown>) => p.then(() => { throw new Error('aucune erreur levée'); }, (e: Error) => e);

describe('client Fantasy', () => {
  it('GET, Bearer, identifiant encodé', async () => {
    const f = repondre({ evenement: { id: 'a&b', nom: 'x' } });
    await detailEvenementFantasy('a&b', f);
    const [url, init] = f.mock.calls[0];
    expect(url).toBe(`${BASE_GT_FANTASY}/tennis?evenement=a%26b`);
    expect(init).toMatchObject({ method: 'GET', cache: 'no-store', headers: { Authorization: `Bearer ${CLE}` } });
  });

  it('droit manquant : dit quoi demander, sans reprendre le texte reçu', async () => {
    const e = await echec(listerEvenementsFantasy(repondre({ erreur: `refus ${CLE}`, code: 'DROIT_ABSENT' }, 403)));
    expect(e.message).toContain('read:fantasy');
    expect(`${e.message} ${e.stack} ${JSON.stringify(e)}`).not.toContain(CLE);
  });

  it('429 : délai de Retry-After', async () => {
    const e = await echec(listerEvenementsFantasy(repondre({ code: 'TROP_DE_REQUETES' }, 429, { 'Retry-After': '12' })));
    expect(e).toMatchObject({ statut: 429, retryApres: 12 });
    expect(e.message).toContain('12 s');
  });

  it('échec réseau, réponse non JSON, clé absente : messages sûrs', async () => {
    const reseau = await echec(listerEvenementsFantasy(vi.fn<typeof fetch>(async () => { throw new Error(`Bearer ${CLE}`); })));
    expect(reseau.message).toBe('Fantasy Game Tracker : échec réseau.');
    const html = await echec(listerEvenementsFantasy(vi.fn<typeof fetch>(async () => new Response('<html>'))));
    expect(html.message).toContain('non JSON');
    vi.stubEnv('GAMETRACKER_PICKS_KEY', '');
    const f = repondre({});
    expect((await echec(listerEvenementsFantasy(f))).message).toContain('absente');
    expect(f).not.toHaveBeenCalled();
  });
});
