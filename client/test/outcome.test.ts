import { expect, it } from 'vitest';
import type { RoomState } from '@lasertag/shared';
import { outcome } from '../src/screens/Results.tsx';

const room = (mode: string, players: [string, string, number][]) =>
  ({ mode, players: players.map(([id, team, kills]) => ({ id, team, kills })) }) as unknown as RoomState;

it('kazananı, berabereliği ve takım toplamını doğru okur', () => {
  const duel = room('duel', [
    ['x', 'a', 3],
    ['y', 'b', 1],
  ]);
  expect([outcome(duel, 'x'), outcome(duel, 'y')]).toEqual(['won', 'lost']);
  expect(
    outcome(
      room('duel', [
        ['x', 'a', 2],
        ['y', 'b', 2],
      ]),
      'x',
    ),
  ).toBe('draw');
  expect(outcome(room('duel', [['x', 'a', 0]]), 'x')).toBe('won');
  // En çok eleyen y, ama takımı geride.
  const teams = room('teams', [
    ['x', 'a', 3],
    ['z', 'a', 3],
    ['y', 'b', 5],
  ]);
  expect([outcome(teams, 'x'), outcome(teams, 'z'), outcome(teams, 'y')]).toEqual(['won', 'won', 'lost']);
});
