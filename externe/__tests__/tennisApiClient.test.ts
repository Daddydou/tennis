import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { classementSimple, estLimiteDebit } from '../tennisApiClient';

// Texte réel renvoyé par l'API le 2027-01-01.
const PAR_SECONDE = '{"message":"You have exceeded the rate limit per second for your plan, BASIC, by the API provider"}';
const DU_JOUR = '{"message":"You have exceeded the DAILY quota for Requests on your current plan, BASIC."}';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function simuler(...reponses: [number, string][]) {
  const f = vi.fn(async () => {
    const [status, corps] = reponses[Math.min(f.mock.calls.length, reponses.length) - 1];
    return new Response(corps, { status });
  });
  vi.stubGlobal('fetch', f);
  return f;
}

describe('limites de l’API tennis', () => {
  it('limite par seconde : attend puis recommence', async () => {
    const f = simuler([429, PAR_SECONDE], [429, PAR_SECONDE], [200, '{"ok":1}']);
    const p = classementSimple('cle', 'atp');
    await vi.runAllTimersAsync();
    expect((await p).donnees).toEqual({ ok: 1 });
    expect(f).toHaveBeenCalledTimes(3);
  });

  it('limite par seconde persistante : s’arrête, sans parler du quota du jour', async () => {
    const f = simuler([429, PAR_SECONDE]);
    const p = classementSimple('cle', 'atp').catch((e: Error) => e.message);
    await vi.runAllTimersAsync();
    const message = await p;
    expect(message).toContain('trop de requêtes à la fois');
    expect(message).not.toContain('quota du jour');
    expect(f).toHaveBeenCalledTimes(4);
  });

  it('quota du jour : un seul appel, message inchangé', async () => {
    const f = simuler([429, DU_JOUR]);
    await expect(classementSimple('cle', 'atp')).rejects.toThrow('quota du jour atteint');
    expect(f).toHaveBeenCalledTimes(1);
    expect(estLimiteDebit(429, DU_JOUR)).toBe(false);
  });
});
