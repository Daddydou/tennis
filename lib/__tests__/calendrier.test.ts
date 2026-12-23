import { describe, expect, it } from 'vitest';
import { lundiSemaineIso, metaTournoi } from '@/lib/calendrier';
import { CALENDRIER, CALENDRIER_WTA, DEBUTS_EXACTS } from '@/lib/calendrierDonnees';

describe('dates de début exactes', () => {
  it('2027 : la vraie date, pas la semaine ISO de 2026 (décalée d’une semaine)', () => {
    expect(metaTournoi('australian-open', 'WTA', 2027, 128).startDate).toBe('2027-01-17');
    expect(metaTournoi('australian-open', 'ATP', 2027, 128).startDate).toBe('2027-01-17');
    expect(metaTournoi('us-open', 'WTA', 2027, 128).startDate).toBe('2027-08-29');
    // Même slug, dates propres à chaque circuit.
    expect(metaTournoi('stuttgart', 'WTA', 2027, 32).startDate).toBe('2027-04-12');
    expect(metaTournoi('stuttgart', 'ATP', 2027, 32).startDate).toBe('2027-06-07');
  });

  it('passe par les alias et les slugs composés', () => {
    expect(metaTournoi('miami', 'WTA', 2027, 96).startDate).toBe('2027-03-16');
    expect(metaTournoi('rolex-monte-carlo', 'ATP', 2027, 56).startDate).toBe('2027-04-04');
  });

  it('saison ou tournoi sans date exacte : lundi de la semaine habituelle', () => {
    expect(metaTournoi('australian-open', 'WTA', 2026, 128).startDate).toBe('2026-01-19');
    expect(metaTournoi('metz', 'ATP', 2027, 32).startDate).toBe(lundiSemaineIso(2027, 45));
  });

  it('nouveaux tournois 2027 reconnus', () => {
    expect(metaTournoi('estoril', 'ATP', 2027, 32)).toMatchObject({ reconnu: true, surface: 'clay', startDate: '2027-07-19' });
    expect(metaTournoi('bucharest', 'ATP', 2027, 32)).toMatchObject({ reconnu: true, nom: 'Bucarest', startDate: '2027-03-29' });
    expect(metaTournoi('manila', 'WTA', 2027, 32)).toMatchObject({ reconnu: true, categorie: 'WTA250', startDate: '2027-11-01' });
  });

  it('chaque date vise une fiche existante, dans la bonne année et à deux semaines au plus de l’habitude', () => {
    // Tournois réellement déplacés entre 2026 et 2027.
    const DEPLACES = new Set(['ATP brussels', 'WTA rabat']);
    for (const [annee, circuits] of Object.entries(DEBUTS_EXACTS)) {
      for (const tour of ['ATP', 'WTA'] as const) {
        const fiches = tour === 'ATP' ? CALENDRIER : CALENDRIER_WTA;
        for (const [cle, date] of Object.entries(circuits[tour])) {
          expect(fiches[cle], `${tour} ${cle}`).toBeTruthy();
          expect(new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10)).toBe(date);
          expect(date.slice(0, 4)).toBe(annee);
          if (DEPLACES.has(`${tour} ${cle}`)) continue;
          const ecart = Math.abs(Date.parse(date) - Date.parse(lundiSemaineIso(Number(annee), fiches[cle].semaine))) / 86_400_000;
          expect(ecart, `${tour} ${cle} ${date}`).toBeLessThanOrEqual(14);
        }
      }
    }
  });
});
