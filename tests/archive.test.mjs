import test from 'node:test';
import assert from 'node:assert/strict';
import {gamesFor, username} from '../code-samples/archive.js';

test('username trims and lowercases, and rejects unsafe names', () => {
  assert.equal(username('  Sample_Player-1 '), 'sample_player-1');
  for (const bad of ['', 'a/b', 'two words', 'a'.repeat(51)]) {
    assert.throws(() => username(bad), /Enter a Chess\.com username/);
  }
});

test('gamesFor keeps only completed standard Chess.com games, newest first', async t => {
  const game = (id, end_time, changes = {}) => ({
    url: `https://www.chess.com/game/live/${id}`, rules: 'chess', end_time,
    pgn: '[Result "1-0"]\n\n1. e4 1-0',
    white: {username: 'white'}, black: {username: 'black'}, ...changes
  });
  const games = [
    game(1, 100),
    game(2, 300, {pgn: '[Result "1/2-1/2"]\n\n1. e4 1/2-1/2'}),
    game(3, 400, {rules: 'chess960'}),
    game(4, 500, {pgn: '[Result "*"]\n\n1. e4 *'}),
    game(5, 600, {url: undefined})
  ];
  const request = t.mock.method(globalThis, 'fetch', async () => Response.json({games}));

  const found = await gamesFor('Sample', '2026-01');

  assert.deepEqual(request.mock.calls.map(call => call.arguments[0]),
    ['https://api.chess.com/pub/player/sample/games/2026/01']);
  assert.deepEqual(found, [
    {id: '2', end: 300, pgn: games[1].pgn, white: 'white', black: 'black'},
    {id: '1', end: 100, pgn: games[0].pgn, white: 'white', black: 'black'}
  ]);
});
