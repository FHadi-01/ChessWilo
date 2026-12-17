import {Chess} from './vendor/chess.js';
import {Engine} from './engine.js';
import {month, gamesFor, username} from './archive.js';

const $ = id => document.getElementById(id);
const extension = location.protocol === 'chrome-extension:';
const button = (label, action) => {
  const el = document.createElement('button');
  el.textContent = label;
  el.onclick = action;
  return el;
};
let game, positions, cursor, flipped = false, chosen, branch = [];
let engine, paused, busy, partial, generation = 0;
let archiveID = new URLSearchParams(location.search).get('game');

function position(board, command, move) {
  const fen = board.fen();
  const pos = {fen, command, move};
  if (board.isCheckmate()) pos.score = {cp: board.turn() === 'w' ? -100000 : 100000, mate: 0, end:'Checkmate'};
  else if (board.isDraw()) pos.score = {cp:0, end:'Draw'};
  return pos;
}

function load(pgn, source, black = false) {
  if (!pgn?.trim() || pgn.length > 500000) throw Error('Choose one PGN under 500,000 characters.');
  const chess = new Chess();
  if ((pgn.match(/^\[Event\s/gm) || []).length > 1) throw Error('Paste just one game at a time.');
  chess.loadPgn(pgn.trim().replace(/^\uFEFF/, ''));
  const moves = chess.history({verbose:true});
  if (!moves.length || moves.length > 800) throw Error('Choose a game with 1–800 half-moves.');
  const replay = new Chess(moves[0].before);
  const start = 'position fen ' + replay.fen();
  const path = [position(replay, start)];
  let command = start + ' moves';
  for (const move of moves) {
    replay.move(move);
    command += ' ' + move.lan;
    path.push(position(replay, command, move));
  }
  game = chess.getHeaders();
  positions = path;
  cursor = 0;
  flipped = black;
  chosen = null;
  branch = [];
  $('source').textContent = source;
  $('result').textContent = game.Result === '*' ? 'Study' : game.Result;
  $('title').textContent = 'Game review';
  document.title = (game.White || 'White') + ' vs ' + (game.Black || 'Black') + ' · Chess Reviewer';
  $('moves').replaceChildren();
  $('plot').replaceChildren();
  for (const [i,p] of positions.entries()) {
    const bar = button('', () => go(i));
    bar.append(document.createElement('i'));
    p.bar = bar;
    $('plot').append(bar);
    if (!i) continue;
    p.label = p.move.before.split(' ')[5] + (p.move.color === 'w' ? '. ' : '… ') + p.move.san;
    p.btn = button(p.label, () => go(i));
    if (i === 1 && p.move.color === 'b') p.btn.style.gridColumn = '2';
    p.mark = document.createElement('span');
    p.btn.append(p.mark);
    $('moves').append(p.btn);
  }
  $('moves').scrollTop = 0;
  restart();
  draw();
}

const current = () => branch.at(-1) || positions[cursor];
function go(index) {
  const hadLine = branch.length > 0;
  branch = [];
  chosen = null;
  cursor = Math.max(0, Math.min(index,positions.length-1));
  if (hadLine && !paused) restart();
  draw();
}
function back() {
  if (!branch.length) return go(cursor-1);
  branch.pop();
  chosen = null;
  if (!paused) restart();
  draw();
}
function select(sq) {
  const pos = current();
  const chess = new Chess(pos.fen);
  const choices = chosen ? chess.moves({square:chosen, verbose:true}).filter(m => m.to === sq) : [];
  if (!choices.length) {
    chosen = chosen !== sq && chess.get(sq)?.color === chess.turn() ? sq : null;
    drawBoard();
    return;
  }
  const play = move => {
    if (current() !== pos || !move) return;
    chess.move(move);
    const cmd = pos.command + (pos.command.includes(' moves ') ? ' ' : ' moves ') + move.lan;
    branch.push(position(chess, cmd, move));
    chosen = null;
    if (!paused) restart();
    draw();
  };
  if (choices.length === 1) return play(choices[0]);
  const dlg = $('promotion');
  dlg.returnValue = '';
  dlg.onclose = () => play(choices.find(m => m.promotion === dlg.returnValue));
  dlg.showModal();
}

function drawBoard() {
  const {fen,move} = current();
  const board = new Chess(fen);
  const targets = chosen ? board.moves({square:chosen, verbose:true}).map(m => m.to) : [];
  const frag = document.createDocumentFragment();
  for (let i=0; i<64; i++) {
    const n = flipped ? 63-i : i;
    const file = 'abcdefgh'[n%8], rank = 8-Math.floor(n/8);
    const sq = file + rank, piece = board.get(sq);
    const cell = button('', () => select(sq));
    cell.className = 'square ' + ((n%8+rank)%2 ? 'dark' : 'light');
    cell.setAttribute('aria-label', sq + (piece ? ' ' + piece.color + piece.type : ''));
    if ([move?.from, move?.to].includes(sq)) cell.classList.add('last');
    if (sq === chosen) cell.classList.add('selected');
    if (targets.includes(sq)) cell.classList.add('target');
    if (piece) {
      const img = new Image();
      img.alt = '';
      img.src = 'pieces/' + piece.color + piece.type.toUpperCase() + '.svg';
      cell.append(img);
      img.ondragstart = e => e.dataTransfer.setData('text/plain',sq);
    }
    cell.ondragover = e => e.preventDefault();
    cell.ondrop = e => {
      e.preventDefault();
      const from = e.dataTransfer.getData('text/plain');
      if (/^[a-h][1-8]$/.test(from) && board.get(from)?.color === board.turn()) {
        chosen = from;
        select(sq);
      }
    };
    for (const [show,value,cls] of [[i%8===0,rank,'rank'],[i>=56,file,'file']]) {
      if (!show) continue;
      const tag = document.createElement('em');
      tag.className = cls;
      tag.textContent = value;
      cell.append(tag);
    }
    frag.append(cell);
  }
  $('board').replaceChildren(frag);
  $('turn').textContent = posStatus(board);
  $('top').textContent = flipped ? game.White : game.Black;
  $('bottom').textContent = flipped ? game.Black : game.White;
  $('top-dot').style.background = flipped ? 'white' : 'black';
  $('bottom-dot').style.background = flipped ? 'black' : 'white';
  $('balance').parentNode.style.flexDirection = flipped ? 'column' : 'column-reverse';
}
function posStatus(board) {
  return current().score?.end || (board.turn() === 'w' ? 'White' : 'Black') + ' to move';
}
function draw() {
  drawBoard();
  $('reset').disabled = !branch.length;
  $('prev').disabled = !branch.length && !cursor;
  $('next').disabled = cursor === positions.length-1;
  $('title').textContent = branch.length ? 'Explore line' : 'Game review';
  $('counter').textContent = (branch.length ? 'Variation +' + branch.length + ' · ' : '') + cursor + ' / ' + (positions.length-1);
  const el = positions[cursor].btn;
  const list = $('moves');
  if (el) {
    const dy = el.getBoundingClientRect().top - list.getBoundingClientRect().top;
    if (dy < 0 || dy+el.offsetHeight > list.clientHeight) list.scrollTop += dy-list.clientHeight/2;
  } else list.scrollTop = 0;
  paintChart();
  showAnalysis();
}

function scoreText(s) {
  if (!s) return '…';
  if (s.mate === 0) return s.cp > 0 ? '1–0' : '0–1';
  if (s.mate != null) return (s.mate > 0 ? '+' : '−') + 'M' + Math.abs(s.mate);
  return (s.cp > 0 ? '+' : '') + (s.cp/100).toFixed(2);
}
function paintChart() {
  let mistakes = 0;
  for (const [i,p] of positions.entries()) {
    const s = p.score, prev = positions[i-1]?.score;
    const v = s ? 49*Math.tanh(s.cp/400) : 0;
    p.bar.classList.toggle('current',cursor === i);
    p.bar.title = (p.label || 'Start') + '   ' + scoreText(s);
    p.bar.setAttribute('aria-label',p.bar.title);
    const style = p.bar.firstChild.style;
    style.bottom = (50+Math.min(v,0)) + '%';
    style.height = s ? Math.max(2,Math.abs(v))+'%' : '0';
    style.background = v >= 0 ? '#dce8de' : '#728e95';
    if (!i) continue;
    p.btn.classList.toggle('current',cursor===i);
    const loss = prev && s && prev.best !== p.move.lan
      ? (Math.tanh(prev.cp/600) - Math.tanh(s.cp/600)) * (p.move.color === 'w' ? 1 : -1) : 0;
    p.mistake = loss >= .25;
    if (p.mistake) mistakes++;
    p.mark.className = loss >= .5 ? 'bad' : p.mistake ? 'miss' : '';
    p.mark.textContent = (loss >= .5 ? '?? ' : p.mistake ? '? ' : '') + scoreText(s);
    if (p.mistake) style.background = loss >= .5 ? 'var(--red)' : 'var(--gold)';
  }
  $('critical').disabled = !mistakes;
  $('critical').textContent = mistakes ? 'Next mistake ('+ mistakes +') ↗' : 'Next mistake ↗';
  $('progress').max = positions.length;
  $('progress').value = positions.filter(p => p.score).length;
}
function san(fen, moves) {
  const board = new Chess(fen);
  const line = [];
  for (const uci of moves) {
    try {
      line.push(board.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]}).san);
    } catch { break; }
  }
  return line.join(' ');
}

let failure;
function showAnalysis() {
  const pos = current();
  const s = pos.score || (busy === pos ? partial : null);
  $('score').textContent = scoreText(s);
  $('balance').style.height = (50+49*Math.tanh((s?.cp || 0)/400))+'%';
  $('status').textContent = failure || (paused ? 'Paused' : busy ? 'Analyzing…' :
    positions.every(p => p.score) && pos.score ? 'Complete' : 'Preparing…') + (s?.depth ? ' · Depth '+s.depth : '');
  $('pause').textContent = failure ? 'Retry' : paused ? 'Resume' : 'Pause';
  $('pause').disabled = !paused && !busy && positions.every(p=>p.score) && !!pos.score;
  $('suggestion').textContent = s?.end || (s?.best ? 'Best move   ' + san(pos.fen,[s.best]) : 'Waiting for evaluation');
  $('line').textContent = s?.pv ? san(pos.fen,s.pv) : '';
  const prev = positions[cursor-1];
  $('tip').textContent = branch.length ? 'Exploring a variation. Use Return to resume the game.' :
    pos.mistake && prev?.score?.best ? 'Instead of ' + pos.move.san + ', Stockfish preferred ' + san(prev.fen,[prev.score.best]) + '.' :
    'Use ← and → to replay. Select two squares to explore a line.';
}
async function restart(clear = false) {
  const id = ++generation;
  engine?.stop();
  busy = partial = failure = null;
  paused = false;
  if (clear) {
    for (const p of [...positions, ...branch]) if (!p.score?.end) delete p.score;
    paintChart();
  }
  showAnalysis();
  try {
    engine = new Engine();
    await engine.start();
    while (id === generation) {
      // Prioritize the selected position and its predecessor over the remaining scan.
      const pos = [current(), positions[cursor-1], ...positions].find(p=>p && !p.score);
      if (!pos) break;
      busy = pos;
      partial = null;
      showAnalysis();
      const result = await engine.search(pos, Number($('depth').value), info => {
        partial = info;
        if (current() === pos) showAnalysis();
      });
      if (id !== generation) return;
      pos.score = result;
      paintChart();
    }
  } catch (e) {
    if (id !== generation) return;
    failure = e.message;
    paused = true;
  } finally {
    if (id === generation) {
      engine?.stop();
      busy = partial = null;
      showAnalysis();
    }
  }
}

$('start').onclick = () => go(0);
$('prev').onclick = back;
$('next').onclick = () => go(cursor+1);
$('end').onclick = () => go(positions.length-1);
$('reset').onclick = () => go(cursor);
$('flip').onclick = () => { flipped = !flipped; drawBoard(); };
$('critical').onclick = () => {
  const i = positions.findIndex((p,i) => i>cursor && p.mistake);
  go(i<0 ? positions.findIndex(p=>p.mistake) : i);
};
$('depth').onchange = () => restart(true);
$('pause').onclick = () => {
  if (paused) return restart();
  generation++;
  engine?.stop();
  paused = true;
  busy = partial = null;
  showAnalysis();
};
document.addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]') || e.target.matches('input,select,textarea') || e.altKey || e.ctrlKey || e.metaKey) return;
  const key = {ArrowLeft:'prev',ArrowRight:'next',Home:'start',End:'end',f:'flip'}[e.key];
  if (typeof key === 'string') { e.preventDefault(); $(key).click(); }
});

let watching = false, lookupId = 0;
$('date').max = $('date').value = month();
function report(e) { $('error').textContent = e.message || String(e); }
function openDialog(mode=false) {
  ++lookupId;
  watching = mode;
  $('dialog-title').textContent = mode ? 'Watch finished games' : 'Import game';
  $('manual').hidden = $('date-label').hidden = $('date').disabled = mode;
  $('search').textContent = mode ? 'Start watching' : 'Find games';
  $('hint').textContent = mode ? 'Open a background review when Chess.com shows a game result. Check the public archive every minute as a fallback. Refresh existing play tabs after installing.' :
    'Choose a player and month, or open a PGN directly. The public archive can be delayed.';
  $('error').textContent = '';
  $('search').disabled = false;
  $('watch-options').hidden = !mode || !activeUser;
  if (mode && activeUser) $('user').value = activeUser;
  if (!$('dialog').open) $('dialog').showModal();
}
$('import').onclick = () => openDialog();
$('close').onclick = () => $('dialog').close();
$('dialog').onclose = () => { ++lookupId; };
function imported(pgn, source, black) {
  try {
    load(pgn, source, black);
    if (archiveID) {
      history.replaceState(null,'','index.html');
      archiveID = null;
    }
    $('dialog').close();
    $('pgn').value = '';
  } catch(e) { report(e); }
}
function showGames(games, user) {
  const list = $('list');
  list.replaceChildren();
  if (!games.length) {
    list.textContent = 'No finished standard games found. Choose another month or import a PGN.';
    return;
  }
  const filter = document.createElement('input');
  filter.placeholder = 'Filter by opponent, game ID or game URL';
  filter.setAttribute('aria-label', filter.placeholder);
  const rows = document.createElement('div');
  rows.style.display = 'grid';
  filter.oninput = () => {
    const q = filter.value.trim().toLowerCase().replace(/^https?:.*\/(\d+)\/?(?:[?#].*)?$/, '$1');
    const matches = games.filter(g => (g.white+' '+g.black+' '+g.id).toLowerCase().includes(q));
    rows.replaceChildren(...matches.slice(0,100).map(g => {
      const when = new Date(g.end*1000).toLocaleString();
      const pair = g.white+' vs '+g.black;
      return button(pair+' · '+when, () => imported(g.pgn,'Chess.com · '+g.id, g.black.toLowerCase() === user));
    }));
    if (!matches.length) rows.textContent = 'No match in this archive.';
    if (matches.length > 100) rows.append('Showing the newest 100 matches. Filter to narrow the list.');
  };
  list.append(filter,rows);
  filter.oninput();
}
$('lookup').onsubmit = async e => {
  e.preventDefault();
  const id = ++lookupId;
  $('error').textContent = '';
  $('search').disabled = true;
  try {
    const user = username($('user').value);
    if (watching) {
      const reply = await chrome.runtime.sendMessage({type:'watch',user});
      if (reply.error) throw Error(reply.error);
      if (id === lookupId) {
        await sync();
        const {recent} = await chrome.storage.local.get('recent');
        if (recent?.length) {
          openDialog(false);
          $('hint').textContent = 'Watching ' + user + '. Choose a recent game to review now or close this window.';
          showGames(recent,user);
        } else $('dialog').close();
      }
    } else {
      $('list').textContent = 'Fetching finished games…';
      const games = await gamesFor(user,$('date').value);
      if (id === lookupId) showGames(games,user);
    }
  } catch(e) {
    if (id === lookupId) { $('list').replaceChildren(); report(e); }
  } finally { if (id === lookupId) $('search').disabled = false; }
};
$('paste').onclick = () => imported($('pgn').value,'Pasted PGN');
$('file-btn').onclick = () => $('file').click();
$('file').onchange = async () => {
  const file = $('file').files[0];
  if (!file) return;
  try {
    if (file.size > 500000) throw Error('Select one game under 500 KB.');
    imported(await file.text(),file.name);
  } catch(e) { report(e); }
  $('file').value = '';
};
let activeUser;
async function sync() {
  const {watch, recent} = await chrome.storage.local.get(['watch','recent']);
  if (!$('user').value || $('user').value === activeUser) $('user').value = watch?.user || '';
  activeUser = watch?.user;
  $('watch').textContent = watch ? '● Watching ' + watch.user : 'Watch games';
  $('sync').textContent = watch ? watch.error ? watch.error+' Retrying in 5 min.' :
    'Checked ' + new Date(watch.checked).toLocaleTimeString() : '';
  if (!$('dialog').open || watching) {
    $('list').replaceChildren();
    if (recent?.length) showGames(recent, activeUser);
  }
  return recent?.find(g => g.id === archiveID);
}
function acknowledge() {
  if (archiveID && document.visibilityState === 'visible')
    chrome.runtime.sendMessage({type:'seen',id:archiveID}).catch(report);
}
async function boot() {
  if (extension) {
    $('watch').hidden = false;
    $('watch').onclick = () => openDialog(true);
    $('stop').onclick = async () => {
      try {
        const reply = await chrome.runtime.sendMessage({type:'stop'});
        if (reply.error) throw Error(reply.error);
        $('dialog').close();
      } catch(e) { report(e); }
    };
    chrome.storage.onChanged.addListener(() => sync());
    const game = await sync();
    if (game) {
      load(game.pgn,'Chess.com · '+game.id,game.black.toLowerCase() === activeUser);
      document.addEventListener('visibilitychange',acknowledge);
      acknowledge();
      return;
    }
  }
  const sample = await fetch('./assets/example-game.pgn');
  if (!sample.ok) throw Error('Could not open the sample game.');
  load(await sample.text(),'Sample · Opera Game, Paris 1858');
  if (archiveID) { openDialog(); report(Error('Game expired from recent history. Find it by player and month.')); }
}
boot().catch(e => { openDialog(); report(e); });
