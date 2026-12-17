export function month(at = new Date()) {
  return at.toISOString().slice(0, 7);
}

export function username(value) {
  const name = value.trim().toLowerCase();
  if (!/^[a-z0-9_-]{1,50}$/.test(name)) throw Error('Enter a Chess.com username.');
  return name;
}

export function lichessUsername(value) {
  const name = value.trim();
  if (!/^[a-z0-9_-]{2,30}$/i.test(name)) throw Error('Enter a valid Lichess username (2-30 letters, numbers, underscores or hyphens).');
  return name;
}

function tag(pgn, key) {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = pgn.match(new RegExp('^\\['+escaped+'\\s+"((?:\\\\.|[^"])*)"\\]', 'm'));
  return match?.[1]?.replace(/\\(["\\])/g,'$1') || '';
}

function lichessDate(pgn) {
  const date = (tag(pgn,'UTCDate') || tag(pgn,'Date')).split('.');
  const time = (tag(pgn,'UTCTime') || tag(pgn,'Time') || '00:00:00').split(':');
  if (date.length !== 3 || date.some(part => !/^\d+$/.test(part))) return 0;
  return Math.floor(Date.UTC(Number(date[0]),Number(date[1])-1,Number(date[2]),Number(time[0]||0),Number(time[1]||0),Number(time[2]||0))/1000);
}

async function lichessGamesFor(user,date) {
  const player = lichessUsername(user);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(date)) throw Error('Choose a month.');
  const [year,monthNumber] = date.split('-').map(Number);
  const params = new URLSearchParams({since:String(Date.UTC(year,monthNumber-1,1)),until:String(Date.UTC(year,monthNumber,1)-1),max:'300',sort:'dateDesc',opening:'true'});
  const url = 'https://lichess.org/api/games/user/'+encodeURIComponent(player)+'?'+params;
  const res = await fetch(url,{credentials:'omit',cache:'no-cache',signal:AbortSignal.timeout(20000),headers:{Accept:'application/x-chess-pgn'}});
  if (res.status === 429) throw Error('Lichess is rate limiting requests. Wait a minute, then try again.');
  if (res.status === 404) throw Error('Lichess player or public archive not found. Check the username.');
  if (!res.ok) throw Error('Lichess returned HTTP '+res.status+'. Try importing a PGN instead.');
  const text = (await res.text()).replace(/\r/g,'').trim();
  if (!text) return [];
  return text.split(/(?=^\[Event\s)/m).map(pgn=>pgn.trim()).filter(pgn=>pgn.startsWith('[Event '))
    .filter(pgn=>{
      const variant=tag(pgn,'Variant');
      return (!variant || /^standard$/i.test(variant)) && /\[Result\s+"(1-0|0-1|1\/2-1\/2)"\]/.test(pgn);
    })
    .map(pgn=>{
      const site=tag(pgn,'Site'), id=site.match(/\/([a-zA-Z0-9]{8,12})(?:[/?#]|$)/)?.[1] || site;
      return {id,end:lichessDate(pgn),pgn,white:tag(pgn,'White')||'White',black:tag(pgn,'Black')||'Black'};
    }).sort((a,b)=>b.end-a.end);
}

export async function gamesFor(user, date, provider='chesscom') {
  if (provider === 'lichess') return lichessGamesFor(user,date);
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

