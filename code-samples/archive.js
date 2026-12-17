export function month(at = new Date()) {
  return at.toISOString().slice(0, 7);
}

export function username(value) {
  const name = value.trim().toLowerCase();
  if (!/^[a-z0-9_-]{1,50}$/.test(name)) throw Error('Enter a Chess.com username.');
  return name;
}

export async function gamesFor(user, date) {
  const player = username(user);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(date)) throw Error('Choose a month.');
  const url = 'https://api.chess.com/pub/player/' + player + '/games/' + date.replace('-', '/');
  const res = await fetch(url, { credentials: 'omit', cache: 'no-cache', signal: AbortSignal.timeout(15000) });
  if (res.status === 429) throw Error('Chess.com is rate limiting requests. Try again later.');
  if (res.status === 404) throw Error('Player or archive not found. Check the username and month.');
  if (!res.ok) throw Error('Chess.com returned HTTP ' + res.status + '. Try a PGN instead.');
  const { games } = await res.json();
  if (!Array.isArray(games)) throw Error('Unexpected Chess.com response.');
  return games.filter(g => g.rules === 'chess' && g.end_time && g.pgn &&
      /\[Result\s+"(1-0|0-1|1\/2-1\/2)"\]/.test(g.pgn))
    .map(g => ({
      id: g.url?.match(/\/(\d+)\/?(?:[?#].*)?$/)?.[1],
      end: g.end_time, pgn: g.pgn, white: g.white.username, black: g.black.username
    })).filter(g => g.id).sort((a,b) => b.end - a.end);
}
