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
  const params = new URLSearchParams({max:'3000',sort:'dateDesc',opening:'true'});
  if(date){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(date))throw Error('Choose a valid month.');const [year,monthNumber]=date.split('-').map(Number);params.set('since',String(Date.UTC(year,monthNumber-1,1)));params.set('until',String(Date.UTC(year,monthNumber,1)-1));}
  const url = 'https://lichess.org/api/games/user/'+encodeURIComponent(player);
  let text='', until=params.get('until');
  while(true) {
    if(until)params.set('until',until);
    const res = await fetch(url+'?'+params,{credentials:'omit',cache:'no-cache',signal:AbortSignal.timeout(30000),headers:{Accept:'application/x-chess-pgn'}});
    if (res.status === 429) throw Error('Lichess is rate limiting requests. Wait a minute, then try again.');
    if (res.status === 404) throw Error('Lichess player or public archive not found. Check the username.');
    if (!res.ok) throw Error('Lichess returned HTTP '+res.status+'. Try importing a PGN instead.');
    const chunk=(await res.text()).replace(/\r/g,'').trim();
    if(!chunk)break;
    text += '\n'+chunk;
    const games=chunk.split(/(?=^\[Event\s)/m).filter(pgn=>pgn.startsWith('[Event '));
    const dates=games.map(lichessDate).filter(Boolean);
    if(games.length<3000 || !dates.length)break;
    const next=String(Math.min(...dates)*1000-1);
    if(until && Number(next)>=Number(until))break;
    until=next;
  }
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
  let months=[];
  if(date){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(date))throw Error('Choose a valid month.');months=[date.replace('-', '/')];}
  else {const idx=await fetch('https://api.chess.com/pub/player/'+player+'/games/archives',{credentials:'omit',cache:'no-cache',signal:AbortSignal.timeout(15000)});if(!idx.ok)throw Error('Chess.com archive unavailable. Check the username.');const data=await idx.json();months=(data.archives||[]).reverse().map(x=>x.split('/').slice(-2).join('/'));}
  const fetched=[];
  for(let i=0;i<months.length;i+=4){
    const batch=await Promise.all(months.slice(i,i+4).map(async m=>{const res=await fetch('https://api.chess.com/pub/player/'+player+'/games/'+m,{credentials:'omit',cache:'no-cache',signal:AbortSignal.timeout(15000)});if(res.status===429)throw Error('Chess.com is rate limiting requests. Try again later.');if(!res.ok)throw Error('Chess.com returned HTTP '+res.status+'. Try importing a PGN instead.');return res.json();}));
    fetched.push(...batch);
  }
  const games=fetched.flatMap(x=>x.games||[]);
  if (!Array.isArray(games)) throw Error('Unexpected Chess.com response.');
  return games.filter(g => g.rules === 'chess' && g.end_time && g.pgn &&
      /\[Result\s+"(1-0|0-1|1\/2-1\/2)"\]/.test(g.pgn))
    .map(g => ({
      id: g.url?.match(/\/(\d+)\/?(?:[?#].*)?$/)?.[1],
      end: g.end_time, pgn: g.pgn, white: g.white.username, black: g.black.username
    })).filter(g => g.id).sort((a,b) => b.end - a.end);
}


