import { describe, expect, it } from 'vitest';
import { parseExtract } from '@/lib/parserExtraction';

const m = (round: string, round_label: string, position: number) => ({
  match_id: `${round}${position}`, round, round_label, position, half: 'top', status: 'completed',
  players: [{ id: `a${position}`, name: 'A', winner: true }, { id: `b${position}`, name: 'B' }],
});

describe('parseExtract : qualifications', () => {
  it('ignore les matchs de qualification mêlés au tableau principal', () => {
    const r = parseExtract({
      source_url: 'https://www.atptour.com/en/scores/archive/tokyo/329/2026/draws',
      tour: 'ATP',
      matches: [
        m('1ST_ROUND_QUALIFYING', '1st Round Qualifying', 0),
        m('2ND_ROUND_QUALIFYING', '2nd Round Qualifying', 0),
        m('R32', 'Round of 32', 0),
        m('QF', 'Quarterfinals', 0),
      ],
    });
    expect(r.roundsFound).toEqual(['R32', 'QF']);
    expect(r.matchCount).toBe(2);
  });
});
