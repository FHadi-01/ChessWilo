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

const openings = [
  ['e4 e5 Nf3 Nc6 Bb5','Ruy Lopez','Morphy Defense'],
  ['e4 e5 Nf3 Nc6 Bb5 a6','Ruy Lopez','Morphy Defense'],
  ['e4 e5 Nf3 Nc6 Bc4','Italian Game','Giuoco Piano'],
  ['e4 e5 Nf3 Nc6 Bc4 Bc5','Italian Game','Giuoco Piano'],
  ['e4 e5 Nf3 Nc6 d4','Scotch Game','Classical Variation'],
  ['e4 e5 Nc3','Vienna Game',''],
  ['e4 e6','French Defense',''],
  ['e4 e6 d4 d5','French Defense',''],
  ['e4 c6','Caro-Kann Defense',''],
  ['e4 c6 d4 d5','Caro-Kann Defense',''],
  ['e4 c5','Sicilian Defense',''],
  ['e4 c5 Nf3 d6','Sicilian Defense','Classical Variation'],
  ['e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 d6','Sicilian Defense','Classical Variation'],
  ['d4 d5 c4','Queen's Gambit',''],
  ['d4 d5 c4 e6','Queen's Gambit Declined',''],
  ['d4 d5 c4 dxc4','Queen's Gambit Accepted',''],
  ['d4 Nf6 c4 g6','King's Indian Defense',''],
  ['d4 Nf6 c4 e6','Indian Defense',''],
  ['d4 Nf6 c4 c5','Benoni Defense',''],
  ['e4 e5 f4','King's Gambit',''],
  ['e4 e5 Nf3 Nf6','Petrov Defense',''],
  ['e4 e5 Nf3 d6','Philidor Defense',''],
  ['Nf3 d5 g3','R�ti Opening',''],
  ['c4','English Opening',''],
  ['e4 e5 Nf3 Nc6 Bc4 Nf6','Two Knights Defense',''],
  ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O','Ruy Lopez','Morphy Defense, Closed Variation']
];
function openingName(path) {
  const sans = path.slice(1).map(p=>p.move?.san).filter(Boolean);
  const found = openings.filter(([line])=>{
    const prefix = line.split(' ');
    return prefix.length <= sans.length && prefix.every((m,i)=>m===sans[i]);
  }).sort((a,b)=>b[0].split(' ').length-a[0].split(' ').length)[0];
  return found ? found[1]+(found[2]?' � '+found[2]:'') : 'Opening � not identified';
}

function load(pgn, source, black = false) {
  if (!pgn?.trim() || pgn.length > 500000) throw Error('Choose one PGN under 500,000 characters.');
  const chess = new Chess();
  if ((pgn.match(/^\[Event\s/gm) || []).length > 1) throw Error('Paste just one game at a time.');
  chess.loadPgn(pgn.trim().replace(/^\uFEFF/, ''));
  const moves = chess.history({verbose:true});
  if (!moves.length || moves.length > 800) throw Error('Choose a game with 1-800 half-moves.');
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
  $('opening').hidden = false;
  $('opening').textContent = openingName(path);
  positions = path;
  cursor = 0;
  flipped = black;
  chosen = null;
  branch = [];
  $('source').textContent = source;
  $('result').textContent = game.Result === '*' ? 'Study' : game.Result;
  $('title').textContent = 'Game review';
  document.title = (game.White || 'White') + ' vs ' + (game.Black || 'Black') + ' � Chess Reviewer';
  $('moves').replaceChildren();
  $('plot').replaceChildren();
  for (const [i,p] of positions.entries()) {
    const bar = button('', () => go(i));
    bar.append(document.createElement('i'));
    p.bar = bar;
    $('plot').append(bar);
    if (!i) continue;
    p.label = p.move.before.split(' ')[5] + (p.move.color === 'w' ? '. ' : '. ') + p.move.san;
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
  drawArrows();
  $('turn').textContent = posStatus(board);
  $('top').textContent = flipped ? game.White : game.Black;
  $('bottom').textContent = flipped ? game.Black : game.White;
  $('top-dot').style.background = flipped ? 'white' : 'black';
  $('bottom-dot').style.background = flipped ? 'black' : 'white';
  $('balance').parentNode.style.flexDirection = flipped ? 'column' : 'column-reverse';
}
function drawArrows() {
  const svg=$('arrows'), rect=$('board').getBoundingClientRect();
  svg.replaceChildren();
  svg.setAttribute('viewBox','0 0 800 800');
  const scores=(current()?.candidates || current()?.score?.lines || []).filter(Boolean);
  const colors=['#24b35c','#55a8f5','#c399ff'];
  scores.slice(0,3).forEach((line,i)=>{
    const uci=line?.best||line?.pv?.[0]; if(typeof uci!=='string'||uci.length<4)return;
    const sq=(name)=>{const file='abcdefgh'.indexOf(name[0]),rank=Number(name[1])-1;const x=flipped?7-file:file,y=flipped?rank:7-rank;return [x*100+50,y*100+50]};
    const [x1,y1]=sq(uci.slice(0,2)),[x2,y2]=sq(uci.slice(2,4));
    const marker='arrow-head-'+i, defs=document.createElementNS('http://www.w3.org/2000/svg','defs'),m=document.createElementNS(defs.namespaceURI,'marker');
    m.id=marker;m.setAttribute('markerWidth','8');m.setAttribute('markerHeight','8');m.setAttribute('refX','6');m.setAttribute('refY','3');m.setAttribute('orient','auto');
    const tip=document.createElementNS(defs.namespaceURI,'path');tip.setAttribute('d','M0,0 L0,6 L6,3 z');tip.setAttribute('fill',colors[i]);m.append(tip);defs.append(m);svg.append(defs);
    const path=document.createElementNS(defs.namespaceURI,'path');path.setAttribute('d',`M ${x1} ${y1} L ${x2} ${y2}`);path.setAttribute('stroke',colors[i]);path.setAttribute('stroke-width',i?'15':'20');path.setAttribute('stroke-linecap','round');path.setAttribute('marker-end',`url(#${marker})`);path.setAttribute('opacity',i?'.72':'.9');svg.append(path);
  });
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
  $('counter').textContent = (branch.length ? 'Variation +' + branch.length + ' � ' : '') + cursor + ' / ' + (positions.length-1);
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
  if (!s) return '.';
  if (s.mate === 0) return s.cp > 0 ? '1-0' : '0-1';
  if (s.mate != null) return (s.mate > 0 ? '+' : '-') + 'M' + Math.abs(s.mate);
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
    p.loss = loss;
    if (p.mistake) mistakes++;
    const label=quality(loss);
    p.mark.className = label.className;
    p.mark.textContent = label.icon+' '+scoreText(s);
    if (p.mistake) style.background = loss >= .5 ? 'var(--red)' : 'var(--gold)';
  }
  $('critical').disabled = !mistakes;
  $('critical').textContent = mistakes ? 'Next mistake ('+ mistakes +') ?' : 'Next mistake ?';
  $('progress').max = positions.length;
  $('progress').value = positions.filter(p => p.score).length;
}
function quality(loss) {
  if(loss>=.7)return {icon:'??',name:'Blunder',className:'bad'};
  if(loss>=.4)return {icon:'?',name:'Mistake',className:'miss'};
  if(loss>=.22)return {icon:'?!',name:'Inaccuracy',className:'miss'};
  if(loss<.025)return {icon:'?',name:'Best',className:'good'};
  if(loss<.07)return {icon:'�',name:'Excellent',className:'good'};
  if(loss<.14)return {icon:'?',name:'Good',className:'good'};
  return {icon:'�',name:'Played',className:''};
}
function explanation(p, prev) {
  if(!prev?.score||!p?.score)return '';
  const loss=Math.max(0,p.loss||0), pawnLoss=Math.abs(prev.score.cp-p.score.cp)/100;
  const label=quality(loss);
  const best=prev.score.best&&san(prev.fen,[prev.score.best]);
  if(!loss)return 'Strong move. It keeps the position close to Stockfish's best line.';
  if(p.score.mate!==null&&p.score.mate!==undefined&&p.score.mate<0)
    return 'This allows a forced checkmate. '+(best?'Play '+best+' to avoid it.':'');
  if(prev.score.mate!==null&&prev.score.mate!==undefined&&prev.score.mate>0)
    return 'This lets a forced checkmate slip away. '+(best?'Stockfish found mate with '+best+'.':'');
  const before=new Chess(prev.fen),after=new Chess(p.fen);
  const values={p:1,n:3,b:3,r:5,q:9,k:0};
  let swing=0;
  for(const from of 'abcdefgh'.split('').flatMap(f=>'12345678'.split('').map(r=>f+r))) {
    const a=before.get(from),b=after.get(from);
    if(a?.color==='w')swing-=values[a.type];
    if(a?.color==='b')swing+=values[a.type];
    if(b?.color==='w')swing+=values[b.type];
    if(b?.color==='b')swing-=values[b.type];
  }
  const lost=Math.max(0,p.move.color==='w'?-swing:swing);
  let why;
  if(lost>=3)why='It leaves material en prise, costing about '+lost+' points of material.';
  else if(after.isCheckmate())why='It allows immediate checkmate.';
  else if(pawnLoss>=2)why='The evaluation swings by about '+pawnLoss.toFixed(1)+' pawns, so the position becomes much harder to hold.';
  else why='It gives up about '+pawnLoss.toFixed(1)+' pawns of engine evaluation.';
  return label.name+'. '+why+(best?' Stockfish prefers '+best+'.':'');
}
function centerTip(fen) {
  const b=new Chess(fen);
  const developed=['b1','g1','c1','f1','b8','g8','c8','f8'].filter(sq=>b.get(sq)).length;
  const center=['d4','e4','d5','e5'].filter(sq=>{const p=b.get(sq);return p&&(p.type==='p'||p.type==='n')}).length;
  if(developed>=4&&center<2)return 'Opening tip � Develop your knights and bishops toward the centre. Central control gives your pieces more useful squares.';
  return '';
}
function san(fen, moves) {
  if(!Array.isArray(moves))return '';
  const board = new Chess(fen);
  const line = [];
  for (const uci of moves) {
    if(typeof uci!=='string'||uci.length<4)break;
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
  $('status').textContent = failure || (paused ? 'Paused' : busy ? 'Analyzing.' :
    positions.every(p => p.score) && pos.score ? 'Complete' : 'Preparing.') + (s?.depth ? ' � Depth '+s.depth : '');
  $('pause').textContent = failure ? 'Retry' : paused ? 'Resume' : 'Pause';
  $('pause').disabled = !paused && !busy && positions.every(p=>p.score) && !!pos.score;
  $('suggestion').textContent = s?.end || (s?.best ? 'Best move   ' + san(pos.fen,[s.best]) : 'Waiting for evaluation');
  $('line').textContent = s?.pv ? san(pos.fen,s.pv) : '';
  const lines=s?.lines?.length?s.lines:[s].filter(x=>x?.best);
  pos.candidates=lines;
  const cards=lines.filter(Boolean).slice(0,3).map((item,i)=>{
    const el=document.createElement('div');el.className='candidate';
    const tag=document.createElement('b');tag.textContent=['Best','2nd','3rd'][i];
    const move=document.createElement('strong');move.textContent=san(pos.fen,[item.best||item.pv?.[0]])||'-';
    const score=document.createElement('span');score.textContent=scoreText(item);
    el.append(tag,move,score);return el;
  });
  $('candidates').replaceChildren(...cards);
  drawArrows();
  const prev=positions[cursor-1];
  const currentMove=positions[cursor];
  const issue=currentMove?.loss>=.22?explanation(currentMove,prev):'';
  const tip=centerTip(pos.fen);
  $('coach').hidden=!(issue||tip);
  $('coach').replaceChildren();
  if(issue){const title=document.createElement('b');title.textContent=quality(currentMove.loss).icon+' '+quality(currentMove.loss).name;const detail=document.createElement('p');detail.textContent=issue;$('coach').append(title,detail);}
  if(tip){const detail=document.createElement('p');detail.textContent=tip;$('coach').append(detail);}
  $('tip').textContent = branch.length ? 'Exploring a variation. Use Return to resume the game.' :
    pos.mistake && prev?.score?.best ? explanation(pos,prev) :
    'Use  and  to replay. Select two squares to explore a line.';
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
function report(e) {
  console.error('[Chess Reviewer]', e?.stack || e);
  $('error').textContent = e?.message || String(e);
}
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
      return button(pair+' � '+when, () => imported(g.pgn,'Chess.com � '+g.id, g.black.toLowerCase() === user));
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
      $('list').textContent = 'Fetching finished games.';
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
  $('watch').textContent = watch ? '? Watching ' + watch.user : 'Watch games';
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
      load(game.pgn,'Chess.com � '+game.id,game.black.toLowerCase() === activeUser);
      document.addEventListener('visibilitychange',acknowledge);
      acknowledge();
      return;
    }
  }
  const sample = await fetch('./assets/example-game.pgn');
  if (!sample.ok) throw Error('Could not open the sample game.');
  load(await sample.text(),'Sample � Opera Game, Paris 1858');
  if (archiveID) { openDialog(); report(Error('Game expired from recent history. Find it by player and month.')); }
}
boot().catch(e => { openDialog(); report(e); });

