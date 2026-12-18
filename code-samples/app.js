import {Chess} from './vendor/chess.js';
import {Engine} from './engine.js?v=1.2.6';
import {month, gamesFor, username, lichessUsername} from './archive.js';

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
let markedSquares=new Set(), userArrows=new Set(), annotationStart=null;
let autoTimer = null, lastMoveSound = null;
let profileLookup = 0;
const prefs = Object.assign({arrows:false, hideArrows:false, hidePanel:false, animation:true, sound:true}, JSON.parse(localStorage.getItem('reviewPrefs') || '{}'));
function savePrefs(){localStorage.setItem('reviewPrefs',JSON.stringify(prefs));}
let retryState = null, gradePublishSignature = '';
let archiveID = new URLSearchParams(location.search).get('game');
let gameProvider = 'chesscom';
function profileUrl(name) {
  if (!name || !/^[a-z0-9_-]{1,50}$/i.test(name)) return '#';
  return (gameProvider === 'lichess' ? 'https://lichess.org/@/' : 'https://www.chess.com/member/') + encodeURIComponent(name);
}
async function updateProfiles(source) {
  const id=++profileLookup;
  gameProvider = /lichess\.org|lichess/i.test(source+' '+(game.Site||'')) ? 'lichess' : 'chesscom';
  for(const color of ['White','Black']) game[color+'Photo']='';
  const names=[game.White,game.Black].filter(name=>name && /^[a-z0-9_-]{1,50}$/i.test(name));
  await Promise.all(names.map(async name=>{
    try {
      const url=gameProvider==='lichess' ? 'https://lichess.org/api/user/'+encodeURIComponent(name) : 'https://api.chess.com/pub/player/'+encodeURIComponent(name.toLowerCase());
      const res=await fetch(url,{credentials:'omit',signal:AbortSignal.timeout(7000)});
      if(!res.ok)return;
      const data=await res.json();
      const photo=gameProvider==='lichess' ? data.profile?.picture : data.avatar;
      if(id===profileLookup && typeof photo==='string' && /^https:\/\//.test(photo)) {
        for(const color of ['White','Black']) if(game[color]?.toLowerCase()===name.toLowerCase()) game[color+'Photo']=photo;
        drawPlayers();
      }
    } catch {}
  }));
}

const pieceValues = {p:1, n:3, b:3, r:5, q:9};
function position(board, command, move, previous) {
  const fen = board.fen();
  // Record actual captures, including en passant, independently of promotions.
  const captures = {...(previous?.captures || {w:'', b:''})};
  if (move?.captured) captures[move.color] += move.captured;
  let material = 0;
  for (const piece of fen.split(' ')[0]) {
    const value = pieceValues[piece.toLowerCase()] || 0;
    material += piece === piece.toUpperCase() ? value : -value;
  }
  const pos = {fen, command, move, captures, material};
  if (board.isCheckmate()) pos.score = {cp: board.turn() === 'w' ? -100000 : 100000, mate: 0, end:'Checkmate'};
  else if (board.isDraw()) pos.score = {cp:0, end:'Draw'};
  return pos;
}

const openings = [
  ['e4','King\'s Pawn Game',''],
  ['d4','Queen\'s Pawn Game',''],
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
  ['d4 d5 c4',"Queen's Gambit",''],
  ['d4 d5 c4 e6',"Queen's Gambit Declined",''],
  ['d4 d5 c4 dxc4',"Queen's Gambit Accepted",''],
  ['d4 Nf6 c4 g6',"King's Indian Defense",''],
  ['d4 Nf6 c4 e6','Indian Defense',''],
  ['d4 Nf6 c4 c5','Benoni Defense',''],
  ['e4 e5 f4',"King's Gambit",''],
  ['e4 e5 Nf3 Nf6','Petrov Defense',''],
  ['e4 e5 Nf3 d6','Philidor Defense',''],
  ['Nf3 d5 g3','Réti Opening',''],
  ['c4','English Opening',''],
  ['e4 e5 Nf3 Nc6 Bc4 Nf6','Two Knights Defense',''],
  ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O','Ruy Lopez','Morphy Defense, Closed Variation']
  ,['e4 e5 Nf3 Nc6 Nc3','Four Knights Game','']
  ,['e4 e5 Nf3 Nc6 d4 exd4 Nxd4','Scotch Game','']
  ,['e4 e5 Nf3 Nc6 Bc4 Nf6','Two Knights Defense','']
  ,['e4 e5 Nf3 Nc6 Bb5 Nf6','Ruy Lopez','Berlin Defense']
  ,['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7','Ruy Lopez','Closed Defense']
  ,['e4 e5 Nf3 Nc6 Bc4 Bc5 c3','Italian Game','Giuoco Piano']
  ,['e4 c5 Nf3 Nc6 d4 cxd4 Nxd4','Sicilian Defense','Open Variation']
  ,['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3','Sicilian Defense','Open Variation']
  ,['e4 c5 Nf3 g6','Sicilian Defense','Hyperaccelerated Dragon']
  ,['e4 c5 c3','Sicilian Defense','Alapin Variation']
  ,['e4 c6 d4 d5 e5','Caro-Kann Defense','Advance Variation']
  ,['e4 c6 d4 d5 exd5 cxd5','Caro-Kann Defense','Exchange Variation']
  ,['e4 e6 d4 d5 e5','French Defense','Advance Variation']
  ,['e4 e6 d4 d5 Nc3','French Defense','Classical Variation']
  ,['d4 d5 c4 c6','Slav Defense','']
  ,['d4 d5 c4 e6 Nc3 Nf6 Nf3','Queen\'s Gambit Declined','']
  ,['d4 Nf6 c4 e6 Nc3 Bb4','Nimzo-Indian Defense','']
  ,['d4 Nf6 c4 e6 Nf3 b6','Queen\'s Indian Defense','']
  ,['d4 Nf6 c4 g6 Nc3 d5','Grunfeld Defense','']
  ,['d4 Nf6 c4 g6 Nc3 Bg7','King\'s Indian Defense','']
  ,['d4 Nf6 c4 c5 d5 e6','Benoni Defense','']
  ,['d4 Nf6 c4 c5 d5 b5','Benko Gambit','']
  ,['d4 f5','Dutch Defense','']
  ,['d4 Nf6 Nf3 e6 Bf4','London System','']
  ,['d4 d5 Nf3 Nf6 e3','Colle System','']
  ,['c4 e5','English Opening','Reversed Sicilian']
  ,['c4 c5','English Opening','Symmetrical Variation']
  ,['Nf3 d5 c4','Reti Opening','']
];
function openingName(path, headers = {}) {
  const tagged = String(headers.Opening || '').trim();
  const variation = String(headers.Variation || '').trim();
  if (tagged && !/^unknown|^unclassified$/i.test(tagged)) {
    return variation && !tagged.toLowerCase().includes(variation.toLowerCase())
      ? `${tagged}: ${variation}` : tagged;
  }
  const sans = path.slice(1).map(p=>p.move?.san).filter(Boolean);
  const found = openings.filter(([line])=>{
    const prefix = line.split(' ');
    return prefix.length <= sans.length && prefix.every((m,i)=>m===sans[i]);
  }).sort((a,b)=>b[0].split(' ').length-a[0].split(' ').length)[0];
  return found ? found[1]+(found[2]?' · '+found[2]:'') : 'Opening · not identified';
}

function load(pgn, source, black = false) {
  if(autoTimer){clearInterval(autoTimer);autoTimer=null;$('autoplay').textContent='▶ Play';}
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
    path.push(position(replay, command, move, path.at(-1)));
  }
  game = chess.getHeaders();
  updateProfiles(source);
  $('opening').hidden = false;
  $('opening').textContent = openingName(path, game);
  positions = path;
  cursor = 0;
  flipped = black;
  chosen = null;
  branch = [];
  retryState = null;
  gradePublishSignature = '';
  $('source').textContent = source;
  $('result').textContent = game.Result === '*' ? 'Study' : game.Result;
  $('title').textContent = 'Game review';
  document.title = (game.White || 'White') + ' vs ' + (game.Black || 'Black') + ' · ChessWilo';
  $('moves').replaceChildren();
  $('plot').replaceChildren();
  for (const [i,p] of positions.entries()) {
    const bar = button('', () => go(i));
    bar.append(document.createElement('i'));
    p.bar = bar;
    $('plot').append(bar);
    if (!i) continue;
    const number = p.move.before.split(' ')[5];
    const white = p.move.color === 'w';
    p.label = number + (white ? '. ' : '... ') + p.move.san;
    if (white || i === 1) {
      const marker = document.createElement('small');
      marker.textContent = number + '.';
      marker.setAttribute('aria-hidden','true');
      $('moves').append(marker);
    }
    p.btn = button(p.move.san, () => go(i));
    p.btn.style.gridColumn = white ? '2' : '3';
    p.btn.setAttribute('aria-label', p.label);
    if (Number(number) % 2 === 0) p.btn.classList.add('alternate');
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
  retryState = null;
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
    const next=position(chess, cmd, move, pos);
    branch.push(next);
    gradeVariation(next,pos);
    checkRetry(move.lan);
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

function playUci(uci) {
  const pos = current();
  if (typeof uci !== 'string' || uci.length < 4) return;
  const chess = new Chess(pos.fen);
  let move;
  try { move = chess.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]}); }
  catch { return; }
  if (!move) return;
  const cmd = pos.command + (pos.command.includes(' moves ') ? ' ' : ' moves ') + move.lan;
  const next=position(chess, cmd, move, pos);
  branch.push(next);
  gradeVariation(next,pos);
  chosen = null;
  checkRetry(move.lan);
  if (!paused) restart();
  draw();
}

function checkRetry(uci) {
  if (retryState) retryState.result = uci === retryState.best ? 'correct' : 'another';
}

function retryMistake(index) {
  const played=positions[index], before=positions[index-1];
  if (!played || !before?.score?.best) return;
  branch=[]; chosen=null; cursor=index-1;
  retryState={index,best:before.score.best,result:'ready'};
  if (!paused) restart();
  draw();
}

let renderedPosition, dropped = false;
function drawBoard() {
  cancelDrag();
  if (renderedPosition !== current()) {
    clearAnnotations();
    renderedPosition = current();
  }
  const {fen,move} = current();
  document.body.classList.toggle('board-only',prefs.hidePanel);
  if (move && lastMoveSound !== move.lan) { lastMoveSound=move.lan; if(prefs.sound) playMoveSound(move.captured); }
  const board = new Chess(fen);
  const targets = chosen ? board.moves({square:chosen, verbose:true}).map(m => m.to) : [];
  const frag = document.createDocumentFragment();
  for (let i=0; i<64; i++) {
    const n = flipped ? 63-i : i;
    const file = 'abcdefgh'[n%8], rank = 8-Math.floor(n/8);
    const sq = file + rank, piece = board.get(sq);
    const cell = button('', () => select(sq));
    cell.className = 'square ' + ((n%8+rank)%2 ? 'dark' : 'light');
    cell.dataset.square = sq;
    if(markedSquares.has(sq))cell.classList.add('user-marked');
    cell.setAttribute('aria-label', sq + (piece ? ' ' + piece.color + piece.type : ''));
    if ([move?.from, move?.to].includes(sq)) cell.classList.add('last');
    if (sq === chosen) cell.classList.add('selected');
    if (targets.includes(sq)) cell.classList.add(board.get(sq) ? 'target-capture' : 'target');
    if (piece) {
      const img = new Image();
      img.alt = '';
      img.src = 'pieces/' + piece.color + piece.type.toUpperCase() + '.svg';
      cell.append(img);
      img.draggable = false;
      if (piece.color === board.turn()) img.classList.add('movable');
    }
    const reviewed=current();
    if(reviewed?.move?.to===sq&&reviewed.grade){
      const badge=document.createElement('span');
      badge.className='piece-grade-icon '+reviewed.grade.className;
      setGradeGlyph(badge,reviewed.grade.icon);
      badge.title=`${reviewed.grade.name} move - ${scoreText(reviewed.score)}`;
      cell.append(badge);
    }
    for (const [show,value,cls] of [[i%8===0,rank,'rank'],[i>=56,file,'file']]) {
      if (!show) continue;
      const tag = document.createElement('em');
      tag.className = cls;
      tag.textContent = value;
      cell.append(tag);
    }
    frag.append(cell);
  }
  const previousFen = $('board').dataset.fen;
  $('board').replaceChildren(frag);
  $('board').dataset.fen = fen;
  if(!dropped && prefs.animation && move?.to && previousFen === move.before) {
    const piece=$('board').querySelector(`[data-square="${move.to}"] img`);
    if(piece) {
      const from=$('board').querySelector(`[data-square="${move.from}"]`);
      const to=piece.parentElement;
      if(from && to) {
        const a=from.getBoundingClientRect(),b=to.getBoundingClientRect();
        piece.animate([{transform:`translate(${a.left-b.left}px,${a.top-b.top}px)`},{transform:'translate(0,0)'}],{duration:170,easing:'ease-out'});
      }
    }
  }
  drawArrows();
  drawUserAnnotations();
  $('turn').textContent = posStatus(board);
  drawPlayers();
}
function drawCaptures(row, color) {
  const {captures, material} = current();
  const lead = Math.max(0, color === 'w' ? material : -material);
  const key = color + captures[color] + ':' + lead;
  if (row.dataset.key === key) return;
  row.dataset.key = key;
  row.replaceChildren();
  const names = {p:'pawn', n:'knight', b:'bishop', r:'rook', q:'queen'};
  const enemy = color === 'w' ? 'b' : 'w';
  for (const type of 'pnbrq') {
    const count = captures[color].split(type).length - 1;
    if (!count) continue;
    const group = document.createElement('div');
    group.className = 'taken-group';
    for (let i = 0; i < count; i++) {
      const icon = new Image();
      icon.src = 'pieces/' + enemy + type.toUpperCase() + '.svg';
      icon.alt = i ? '' : count + ' ' + names[type] + (count > 1 ? 's' : '');
      icon.draggable = false;
      group.append(icon);
    }
    row.append(group);
  }
  if (lead) {
    const points = document.createElement('b');
    points.textContent = '+' + lead;
    points.title = 'Material advantage';
    row.append(points);
  }
  row.hidden = !row.childElementCount;
}

function drawPlayers() {
  for(const [id,color] of [['top',flipped?'w':'b'],['bottom',flipped?'b':'w']]) {
    const player=color==='w'?'White':'Black';
    const link=$(id);
    const identity = JSON.stringify([gameProvider,game[player],game[player+'Elo'],game[player+'Photo'],player]);
    if (link.dataset.identity === identity) {
      drawCaptures(link.querySelector('.captures'), color);
      continue;
    }
    link.dataset.identity = identity;
    link.href=profileUrl(game[player]);
    let photo=$(id+'-photo');
    if(!photo){photo=document.createElement('img');photo.id=id+'-photo';photo.alt='';}
    const label=document.createElement('strong');
    label.textContent = game[player] || player;
    const rating = document.createElement('small');
    rating.textContent = '(' + (game[player+'Elo'] || '—') + ')';
    const details = document.createElement('div');
    details.className = 'player-details';
    const name = document.createElement('div');
    name.className = 'player-name';
    name.append(label, rating);
    const row = document.createElement('div');
    row.className = 'captures';
    drawCaptures(row, color);
    details.append(name, row);
    link.replaceChildren(photo,details);
    photo.src=game[player+'Photo']||'icon.png';
  }
  $('top-dot').style.background = flipped ? 'white' : 'black';
  $('bottom-dot').style.background = flipped ? 'black' : 'white';
  $('meter').classList.toggle('flipped', flipped);
}
function renderArrow(svg,from,to,color='#f9bd2d') {
  if (!/^[a-h][1-8]$/.test(from) || !/^[a-h][1-8]$/.test(to) || from===to) return;
  const point=sq=>{const f='abcdefgh'.indexOf(sq[0]),r=Number(sq[1])-1;return [flipped?750-f*100:f*100+50,flipped?r*100+50:750-r*100];};
  const [x1,y1]=point(from),[x2,y2]=point(to),dx=x2-x1,dy=y2-y1;
  const knight=(Math.abs(dx)===200&&Math.abs(dy)===100)||(Math.abs(dx)===100&&Math.abs(dy)===200);
  const corner=knight ? (Math.abs(dx)>Math.abs(dy)?[x2,y1]:[x1,y2]) : [x1,y1];
  const vx=x2-corner[0],vy=y2-corner[1],length=Math.hypot(vx,vy)||1,ux=vx/length,uy=vy/length;
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',`M ${x1} ${y1} ${knight?`L ${corner[0]} ${corner[1]} `:''}L ${x2-ux*28} ${y2-uy*28}`);
  path.setAttribute('fill','none');path.setAttribute('stroke',color);path.setAttribute('stroke-width','22');path.setAttribute('stroke-linejoin','miter');path.setAttribute('opacity','.78');svg.append(path);
  const head=document.createElementNS(svg.namespaceURI,'path');
  head.setAttribute('d',`M ${x2} ${y2} L ${x2-ux*40-uy*28} ${y2-uy*40+ux*28} L ${x2-ux*40+uy*28} ${y2-uy*40-ux*28} Z`);
  head.setAttribute('fill',color);head.setAttribute('opacity','.78');svg.append(head);
}
const rankColors = ['#81b64c','#f0c14b','#df5a4d'];
function recommendations(score, fen) {
  const best = score?.lines?.[0] || score;
  if (!best?.best) return [];
  const sign = fen.split(' ')[1] === 'w' ? 1 : -1;
  const moves = [best];
  for (const line of score.lines?.slice(1,3) || []) {
    if (!line?.best || line.depth !== best.depth || moves.some(m=>m.best===line.best)) continue;
    // Keep alternatives within one pawn. Never suggest walking into mate.
    if (line.mate != null && line.mate*sign < 0) continue;
    if (best.mate != null && !(line.mate*sign > 0)) continue;
    const gap = (best.cp-line.cp)*sign;
    if (gap >= 0 && gap <= 100) moves.push(line);
  }
  return moves;
}
function drawArrows() {
  const svg=$('arrows');svg.replaceChildren();
  if(prefs.hideArrows)return;
  svg.setAttribute('viewBox','0 0 800 800');
  const pos=current();
  const scores=recommendations(pos.score || (busy===pos ? partial : null),pos.fen);
  scores.slice(0,prefs.arrows?3:1).forEach((line,i)=>{
    const uci=line?.best||line?.pv?.[0];
    if(typeof uci==='string')renderArrow(svg,uci.slice(0,2),uci.slice(2,4),rankColors[i]);
  });
}
let moveAudioContext;
function drawUserAnnotations(preview){
  const wrap=document.querySelector('.board-wrap');let svg=document.getElementById('user-arrows');
  if(!svg){svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.id='user-arrows';wrap.append(svg);}
  svg.replaceChildren();svg.setAttribute('viewBox','0 0 800 800');
  const arrows=preview?new Set([...userArrows,preview]):userArrows;
  for(const move of arrows){const [from,to]=move.split(':');renderArrow(svg,from,to);}
}
const boardRoot=$('board');
let drag = null;
function cancelDrag() {
  if (!drag) return;
  const {image, id} = drag;
  drag = null;
  image.style.removeProperty('transform');
  image.classList.remove('lifted');
  if (boardRoot.hasPointerCapture(id)) boardRoot.releasePointerCapture(id);
}
function clearAnnotations() {
  markedSquares.clear();
  userArrows.clear();
  boardRoot.querySelectorAll('.user-marked').forEach(cell => cell.classList.remove('user-marked'));
  endAnnotation();
}
boardRoot.addEventListener('pointerdown', event => {
  if (event.button !== 0 || !event.isPrimary || annotationPointer !== null) return;
  clearAnnotations();
  const image = event.target.closest('.square')?.querySelector('img.movable');
  if (!image) return;
  if (autoTimer) $('autoplay').click();
  const rect = image.getBoundingClientRect();
  drag = {image, id:event.pointerId, from:image.parentElement.dataset.square,
    x:event.clientX, y:event.clientY, cx:rect.left+rect.width/2, cy:rect.top+rect.height/2, moving:false};
  image.classList.add('lifted');
});
document.addEventListener('pointermove', event => {
  if (!drag || event.pointerId !== drag.id) return;
  if (!drag.moving) {
    if (Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<4) return;
    boardRoot.setPointerCapture(drag.id);
    drag.moving = true;
  }
  drag.image.style.transform = `translate3d(${event.clientX-drag.cx}px,${event.clientY-drag.cy-5}px,0) scale(1.06)`;
});
document.addEventListener('pointerup', event => {
  if (!drag || event.pointerId !== drag.id) return;
  const {from,moving} = drag;
  const to = annotationCell(event)?.dataset.square;
  cancelDrag();
  if (!moving || !to || to === from) return;
  chosen = from;
  dropped = true;
  try { select(to); } finally { dropped = false; }
});
for (const type of ['pointercancel','lostpointercapture']) {
  document.addEventListener(type, event => {
    if (drag?.id === event.pointerId) cancelDrag();
  });
}
window.addEventListener('blur', cancelDrag);
let annotationPointer = null;
let previewSquare = null;

function annotationCell(event) {
  return document.elementFromPoint(event.clientX, event.clientY)?.closest('#board [data-square]');
}

function endAnnotation() {
  annotationStart = annotationPointer = previewSquare = null;
  drawUserAnnotations();
}

boardRoot.addEventListener('contextmenu', event => event.preventDefault());
boardRoot.addEventListener('pointerdown', event => {
  if (drag || event.button !== 2 || annotationPointer !== null) return;
  const cell = annotationCell(event);
  if (!cell) return;
  event.preventDefault();
  annotationStart = cell.dataset.square;
  annotationPointer = event.pointerId;
  boardRoot.setPointerCapture(event.pointerId);
});

boardRoot.addEventListener('pointermove', event => {
  if (event.pointerId !== annotationPointer) return;
  const to = annotationCell(event)?.dataset.square;
  if (to === previewSquare) return;
  previewSquare = to;
  drawUserAnnotations(to && to !== annotationStart ? annotationStart + ':' + to : null);
});

boardRoot.addEventListener('pointerup', event => {
  if (event.pointerId !== annotationPointer) return;
  const cell = annotationCell(event);
  if (cell && event.button === 2) {
    const to = cell.dataset.square;
    if (annotationStart === to) {
      const marked = cell.classList.toggle('user-marked');
      if (marked) markedSquares.add(to);
      else markedSquares.delete(to);
    } else {
      const key = annotationStart + ':' + to;
      if (!userArrows.delete(key)) userArrows.add(key);
    }
  }
  endAnnotation();
});

for (const type of ['pointercancel', 'lostpointercapture']) {
  boardRoot.addEventListener(type, event => {
    if (event.pointerId === annotationPointer) endAnnotation();
  });
}
window.addEventListener('blur', () => {
  if (annotationPointer !== null) endAnnotation();
});

function playMoveSound(capture=false){
  try{
    const ctx=moveAudioContext ||= new (window.AudioContext||window.webkitAudioContext)();
    if(ctx.state==='suspended')ctx.resume();
    const now=ctx.currentTime, pitch=capture?470:310, length=capture?.13:.105;
    const tone=ctx.createOscillator(), body=ctx.createGain();
    tone.type='triangle';
    tone.frequency.setValueAtTime(pitch*1.2,now);
    tone.frequency.exponentialRampToValueAtTime(pitch,now+.025);
    body.gain.setValueAtTime(.0001,now);
    body.gain.exponentialRampToValueAtTime(.075,now+.003);
    body.gain.exponentialRampToValueAtTime(.0001,now+length);
    tone.connect(body).connect(ctx.destination);
    tone.start(now);tone.stop(now+length+.01);
    const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.022),ctx.sampleRate);
    const samples=buffer.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*(1-i/samples.length);
    const knock=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),attack=ctx.createGain();
    knock.buffer=buffer;filter.type='bandpass';filter.frequency.value=capture?2200:1350;filter.Q.value=.7;
    attack.gain.setValueAtTime(capture?.14:.11,now);
    attack.gain.exponentialRampToValueAtTime(.0001,now+.022);
    knock.connect(filter).connect(attack).connect(ctx.destination);
    knock.start(now);
  }catch{}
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
  if (!s) return '.';
  if (s.mate === 0) return s.cp > 0 ? '1-0' : '0-1';
  if (s.mate != null) return (s.mate > 0 ? '+' : '-') + 'M' + Math.abs(s.mate);
  return (s.cp > 0 ? '+' : '') + (s.cp/100).toFixed(2);
}
function paintChart() {
  let mistakes = 0;
  for (const [i,p] of positions.entries()) {
    const s = p.score, prev = positions[i-1]?.score;
    p.bar.classList.toggle('current',cursor === i);
    p.btn?.classList.toggle('current',cursor === i);
    if (p.chart && p.chart.score === s && p.chart.previous === prev) {
      if (p.mistake) mistakes++;
      continue;
    }
    p.chart = {score:s,previous:prev};
    p.mistake = false;
    const v = s ? 49*Math.tanh(s.cp/400) : 0;
    p.bar.title = (p.label || 'Start') + '   ' + scoreText(s);
    p.bar.setAttribute('aria-label',p.bar.title);
    const style = p.bar.firstChild.style;
    style.bottom = (50+Math.min(v,0)) + '%';
    style.height = s ? Math.max(2,Math.abs(v))+'%' : '0';
    style.background = v >= 0 ? '#81b64c' : '#625e57';
    if (!i) continue;
    p.stage ??= phaseFor(p.fen,i);
    if(!s){p.loss=null;p.grade=null;p.mark.textContent='';p.mark.title='Waiting for engine analysis';continue;}
    if(!prev){p.loss=null;p.grade=null;p.mark.textContent='';p.mark.title='Waiting for the position before this move';continue;}
    const sign=p.move.color==='w'?1:-1;
    const loss=s&&prev.best!==p.move.lan&&Number.isFinite(prev.cp)&&Number.isFinite(s.cp)
      ? Math.max(0,(Math.tanh(prev.cp/600)-Math.tanh(s.cp/600))*sign) : 0;
    p.loss=loss;
    p.bestMove=prev?.best===p.move.lan;
    p.grade=classifyMove(p,positions[i-1]);
    p.mistake=['Blunder','Mistake','Inaccuracy'].includes(p.grade.name);
    if(p.mistake)mistakes++;
    p.mark.className='move-grade '+p.grade.className;
    p.mark.textContent=p.grade.icon;
    p.mark.title=`${p.grade.name}: ${explanation(p,positions[i-1])}`;
    if(p.mistake)style.background=loss>=.5?'var(--red)':'var(--gold)';
  }
  $('critical').disabled = !mistakes;
  $('critical').textContent = mistakes ? 'Next mistake ('+ mistakes +')' : 'Next mistake';
  $('progress').max = positions.length;
  $('progress').value = positions.filter(p => p.score).length;
  updatePieceGradeBadge();
  phaseSummary();
}
function setGradeGlyph(badge, icon) {
  if (icon === '📖') {
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    svg.classList.add('grade-glyph');
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d','M3 5.5c3.2-.8 6.2-.2 9 1.8v12c-2.8-2-5.8-2.6-9-1.8z M21 5.5c-3.2-.8-6.2-.2-9 1.8v12c2.8-2 5.8-2.6 9-1.8z');
    path.setAttribute('fill','#f7f4e8');path.setAttribute('stroke','#59452e');path.setAttribute('stroke-width','1.2');path.setAttribute('stroke-linejoin','round');
    svg.append(path);badge.append(svg);return;
  }
  const glyph=document.createElement('span');glyph.className='grade-glyph';glyph.textContent=icon;badge.append(glyph);
}
function updatePieceGradeBadge() {
  document.querySelectorAll('.piece-grade-icon').forEach(el=>el.remove());
  const p=current();
  if(!p?.move?.to||!p.grade)return;
  const square=$('board').querySelector(`[data-square="${p.move.to}"]`);
  if(!square)return;
  const badge=document.createElement('span');
  badge.className='piece-grade-icon '+p.grade.className;
  setGradeGlyph(badge,p.grade.icon);
  badge.title=`${p.grade.name} move - ${scoreText(p.score)}`;
  square.title=`${p.grade.name} move, evaluation ${scoreText(p.score)}`;
  square.append(badge);
}
function gradeVariation(p,prev) {
  if(!p?.move||!prev?.score)return;
  const before=prev.score,after=p.score;
  const sign=p.move.color==='w'?1:-1;
  const loss=after&&Number.isFinite(before.cp)&&Number.isFinite(after.cp)
    ? Math.max(0,(Math.tanh(before.cp/600)-Math.tanh(after.cp/600))*sign):0;
  p.loss=loss;
  p.bestMove=before.best===p.move.lan;
  p.stage=phaseFor(prev.fen,cursor+branch.length);
  p.grade=classifyMove(p,prev);
}
function quality(loss) {
  if(loss>=.7)return {icon:'??',name:'Blunder',className:'bad'};
  if(loss>=.4)return {icon:'?',name:'Mistake',className:'mistake'};
  if(loss>=.22)return {icon:'?!',name:'Inaccuracy',className:'inaccuracy'};
  if(loss<.025)return {icon:'\u2605',name:'Best',className:'best'};
  if(loss<.05)return {icon:'\u{1F44D}',name:'Excellent',className:'excellent'};
  if(loss<.14)return {icon:'\u2713',name:'Good',className:'good'};
  return {icon:'.',name:'Played',className:''};
}
function phaseFor(fen, ply) {
  const b=new Chess(fen),pieces=b.board().flat().filter(p=>p&&p.type!=='k');
  const queens=pieces.filter(p=>p.type==='q').length;
  const nonPawn=pieces.filter(p=>p.type==='q'||p.type==='r'||p.type==='b'||p.type==='n').reduce((n,p)=>n+({q:9,r:5,b:3,n:3}[p.type]),0);
  // There is no exact move number for an endgame: use simplification/material.
  // Queenless play with some additional exchanges, or very low material with queens,
  // can both be endgames. Avoid a fixed move-count cutoff.
  if((queens===0&&nonPawn<=38)||nonPawn<=14)return 'Endgame';
  return ply<=20?'Opening':'Middlegame';
}
function classifyMove(p, prev) {
  const loss=Math.max(0,p.loss||0), q=quality(loss);
  if(!prev?.score)return q;
  const sign=p.move.color==='w'?1:-1;
  if(p.score?.mate!=null && p.score.mate*sign<0 && Math.abs(p.score.mate)<=3 &&
     !(prev.score.mate!=null && prev.score.mate*sign<0 && Math.abs(prev.score.mate)<=3))
    return {icon:'??',name:'Blunder',className:'bad'};
  if(p.bestMove&&loss<.025){
    const side=p.move.color,before=new Chess(prev.fen),after=new Chess(p.fen),values={p:1,n:3,b:3,r:5,q:9,k:0};
    const lines=prev.score.lines||[];
    const material=(b,color)=>{let total=0;for(const f of 'abcdefgh')for(const r of '12345678'){const x=b.get(f+r);if(x?.color===color)total+=values[x.type]||0;}return total;};
    const opponent=side==='w'?'b':'w';
    const sacrifice=(material(before,side)-material(after,side))-(material(before,opponent)-material(after,opponent));
    const unique=lines.length>1 && Number.isFinite(lines[0]?.cp) && Number.isFinite(lines[1]?.cp) && Math.abs(lines[0].cp-lines[1].cp)>=70;
    if(sacrifice>=2&&unique&&Number.isFinite(p.score?.cp)&&Number.isFinite(prev.score?.cp)&&Math.abs(p.score.cp-prev.score.cp)<80)return {icon:'!!',name:'Brilliant',className:'brilliant'};
    if(lines.length>1&&Number.isFinite(lines[0]?.cp)&&Number.isFinite(lines[1]?.cp)&&Math.abs(lines[0].cp-lines[1].cp)>=130)return {icon:'!',name:'Great',className:'great'};
  }
  if(p.stage==='Opening'&&p.bestMove&&loss<.025&&!$('opening').textContent.includes('not identified'))return {icon:'\u{1F4D6}',name:'Book',className:'book'};
  if(prev.score.mate!=null&&prev.score.mate>0&&p.score?.mate==null)return {icon:'X',name:'Miss',className:'bad'};
  return q;
}
function phaseSummary() {
  if(!game||!positions)return;
  const cards=[['w',game.White||'White'],['b',game.Black||'Black']].map(([color,name])=>{
    const allMoves=positions.slice(1).filter(p=>p.move?.color===color);
    const moves=allMoves.filter(p=>Number.isFinite(p.loss));
    const avg=moves.length?moves.reduce((n,p)=>n+p.loss,0)/moves.length:null;
    const band=avg==null||moves.length<12?'Not enough analysis':avg<.01?'1800-2000':avg<.035?'1600-1800':avg<.075?'1300-1600':avg<.14?'1100-1300':avg<.23?'800-1100':'Below 800';
    const card=document.createElement('div');card.className='phase-player';
    const title=document.createElement('strong');title.textContent=name;
    const rating=document.createElement('span');rating.textContent=moves.length<allMoves.length?'Provisional estimate '+band:'Estimated performance '+band;
    card.append(title,rating);
    for(const stage of ['Opening','Middlegame','Endgame']){
      const stageMoves=allMoves.filter(p=>p.stage===stage),subset=moves.filter(p=>p.stage===stage),loss=subset.length?subset.reduce((n,p)=>n+p.loss,0)/subset.length:null;
      const row=document.createElement('div');row.className='phase-row';
      const label=document.createElement('span');label.textContent=stage;
      const grade=document.createElement('b');grade.className=loss==null?'':quality(loss).className;grade.textContent=loss==null?(stageMoves.length?'Analyzing':'Not reached'):quality(loss).icon+' '+quality(loss).name;
      row.append(label,grade);card.append(row);
    }
    return card;
  });
  $('summary').replaceChildren(...cards);
  $('summary-note').textContent='Performance is a rough engine estimate, not an official rating.';
}
function publishReviewGrades() {
  if(!extension||!archiveID||!positions?.length)return;
  const moves=positions.slice(1).flatMap((p,i)=>p.grade?[{
    ply:i+1, to:p.move?.to, san:p.move?.san,
    icon:p.grade.icon, name:p.grade.name, className:p.grade.className||'',
    evaluation:scoreText(p.score),
    candidates:recommendations(p.score,p.fen).map(line=>line?.best||line?.pv?.[0]).filter(move=>typeof move==='string'&&/^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(move))
  }]:[]);
  if(!moves.length||moves.some(m=>!m.to||!m.name))return;
  const signature=JSON.stringify(moves);
  if(signature===gradePublishSignature)return;
  gradePublishSignature=signature;
  chrome.runtime.sendMessage({type:'grades',id:String(archiveID),moves})
    .then(reply=>{if(!reply?.ok){gradePublishSignature='';console.warn('[Chess Reviewer] Could not publish move badges',reply?.error);}})
    .catch(e=>{gradePublishSignature='';console.warn('[Chess Reviewer] Could not publish move badges',e);});
}
function explanation(p, prev) {
  if(!prev?.score||!p?.score)return '';
  const loss=Math.max(0,p.loss||0), pawnLoss=Math.abs(prev.score.cp-p.score.cp)/100;
  const label=p.grade||quality(loss);
  const best=prev.score.best&&san(prev.fen,[prev.score.best]);
  if(!loss)return describeStrongMove(p,prev,label);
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
  const moved=p.move?.from&&before.get(p.move.from);
  let why;
  if(after.isCheckmate())why='It allows immediate checkmate.';
  else if(lost>=3)why=`Your ${pieceName(moved)} on ${p.move.from} can be won, losing about ${lost} points of material.`;
  else if(p.move?.captured&&pawnLoss>=.15)why=`The capture on ${p.move.to} misses a stronger tactical reply; the opponent gains about ${pawnLoss.toFixed(1)} pawns of advantage.`;
  else if(moved?.type==='k'&&!before.isCheck()&&pawnLoss>=.12)why='Moving the king now exposes it; castling or developing a piece keeps it safer.';
  else if(p.stage==='Opening'&&['n','b'].includes(moved?.type)&&pawnLoss>=.12)why=`This development move concedes about ${pawnLoss.toFixed(1)} pawns. Develop toward the centre and prepare to castle.`;
  else if(pawnLoss>=2)why=`The evaluation swings about ${pawnLoss.toFixed(1)} pawns. The opponent now has a concrete tactical or material advantage.`;
  else why=`Your ${pieceName(moved)} move ${p.move.san} to ${p.move.to} drops about ${pawnLoss.toFixed(1)} pawns of engine evaluation.`;
  const replyUci=p.score.best||p.score.pv?.[0];
  let replyNote='';
  if(replyUci){
    const replyBoard=new Chess(p.fen);
    try {
      const reply=replyBoard.move({from:replyUci.slice(0,2),to:replyUci.slice(2,4),promotion:replyUci[4]});
      if(reply?.captured)replyNote=` The opponent's best reply is ${reply.san}, winning your ${pieceName({type:reply.captured})} on ${reply.to}.`;
      else if(reply?.san?.includes('+'))replyNote=` The engine's best reply is ${reply.san}, checking your king.`;
      else if(reply)replyNote=` The engine's best reply is ${reply.san}.`;
    } catch {}
  }
  return label.name+'. '+why+replyNote+(best?' Stockfish prefers '+best+'.':'');
}
function pieceName(piece){return ({p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'})[piece?.type]||'piece';}
function describeStrongMove(p,prev,label){
  const b=new Chess(prev.fen),move=p.move,piece=b.get(move.from),to=move.to;
  if(label.name==='Brilliant')return `Brilliant sacrifice: giving up material on ${to} works because the engine confirms the follow-up keeps your advantage.`;
  if(label.name==='Great')return 'Great find: this is the clear engine choice; the alternatives let the opponent defend more easily.';
  if(move.captured)return `Strong capture on ${to}: you win the ${pieceName({type:move.captured})} without giving up your evaluation.`;
  if(move.san?.includes('+'))return `Strong check with your ${pieceName(piece)}: it forces a king response while keeping your position sound.`;
  if(piece?.type==='n'||piece?.type==='b')return `Good development: your ${pieceName(piece)} moves to ${to}, improving its activity while keeping the position near the best line.`;
  if(piece?.type==='p'&&['d4','e4','d5','e5'].includes(to))return `Good central play: the pawn on ${to} claims space and supports active piece play.`;
  return `${label.name} move: ${pieceName(piece)} to ${to} keeps the position close to the engine's best continuation.`;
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

let failure, lastPanelPosition, lastPanelScore, lastPanelGrade, lastRetry, lastResult;
let lastRefresh = 0;
const meter = $('meter');
function followEvaluation(event) {
  const bounds = meter.getBoundingClientRect();
  meter.style.setProperty('--hover-y', (event.clientY - bounds.top) + 'px');
}
meter.addEventListener('pointerenter', followEvaluation);
meter.addEventListener('pointermove', followEvaluation);
meter.addEventListener('pointerleave', () => meter.style.removeProperty('--hover-y'));

function drawMeter(score) {
  const ready = Number.isFinite(score?.cp);
  const cp = ready ? score.cp : 0;
  meter.setAttribute('aria-label', evaluationLabel(score));
  meter.classList.toggle('black-leads', cp < 0);
  $('balance').style.height = (50 + 49 * Math.tanh(cp / 400)) + '%';
  $('eval-detail').textContent = ready ? scoreText(score) : '';
  // The end label shows magnitude. The side of the bar supplies the color.
  const short = !ready ? '' : score.mate === 0 ? scoreText(score) :
    score.mate != null ? 'M' + Math.abs(score.mate) :
    (Math.trunc(Math.abs(cp) / 10) / 10).toFixed(1);
  $('eval-short').textContent = short;
}

function evaluationLabel(score) {
  if (!Number.isFinite(score?.cp)) return 'Waiting for evaluation';
  const side = score.cp > 0 ? 'White' : 'Black';
  if (score.end === 'Draw') return 'Draw';
  if (score.mate === 0) return side + ' wins by checkmate';
  if (score.mate != null) return side + ' mates in ' + Math.abs(score.mate);
  return score.cp === 0 ? '0.00 · Equal' : scoreText(score) + ' · ' + side + ' ahead';
}
function showAnalysis() {
  const pos = current();
  const s = pos.score || (busy === pos ? partial : null);
  $('score').textContent = scoreText(s);
  drawMeter(s);
  $('status').textContent = failure || (paused ? 'Paused' : busy ? 'Analyzing.' :
    positions.every(p => p.score) && pos.score ? 'Complete' : 'Preparing.') + (s?.depth ? ' · Depth '+s.depth : '');
  $('pause').textContent = failure ? 'Retry' : paused ? 'Resume' : 'Pause';
  $('pause').disabled = !paused && !busy && positions.every(p=>p.score) && !!pos.score;
  // Avoid rebuilding SAN, cards and paths when a background search starts.
  if (pos===lastPanelPosition && s===lastPanelScore && pos.grade===lastPanelGrade &&
      lastRetry===retryState && lastResult===retryState?.result && s!==partial) return;
  lastPanelPosition=pos;
  lastPanelScore=s;
  lastPanelGrade=pos.grade;
  lastRetry=retryState;
  lastResult=retryState?.result;
  $('suggestion').textContent = s?.end || (s?.best ? 'Best move   ' + san(pos.fen,[s.best]) : 'Waiting for evaluation');
  $('line').textContent = s?.pv ? san(pos.fen,s.pv) : '';
  const lines=recommendations(s,pos.fen);
  const cards=lines.filter(Boolean).slice(0,3).map((item,i)=>{
    const uci=item?.best||item?.pv?.[0];
    const el=button('',()=>playUci(uci));el.className='candidate';el.style.setProperty('--rank',rankColors[i]);el.setAttribute('aria-label',`${['Best','Second best','Third best'][i]} move ${san(pos.fen,[uci])||''}`);
    const tag=document.createElement('b');tag.textContent=['Best','2nd','3rd'][i];
    const move=document.createElement('strong');move.textContent=san(pos.fen,[item.best||item.pv?.[0]])||'-';
    const score=document.createElement('span');score.textContent=scoreText(item);
    el.append(tag,move,score);return el;
  });
  $('candidates').replaceChildren(...cards);
  drawArrows();
  const canRetry = !branch.length && positions[cursor].mistake && positions[cursor-1]?.score?.best;
  $('coach').hidden = !canRetry && !retryState;
  $('coach').replaceChildren();
  if (canRetry) $('coach').append(button('Replay this moment',()=>retryMistake(cursor)));
  if(retryState){const retryNote=document.createElement('p');retryNote.className='retry-note';retryNote.textContent=retryState.result==='correct'?'Correct! You found the engine move. Continue exploring the line.':retryState.result==='another'?'That move misses the best continuation. Try another move from this position.':'Replay the position and find a stronger move.';$('coach').append(retryNote);}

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
      const pos = !current().score ? current() :
        cursor && !positions[cursor-1].score ? positions[cursor-1] : positions.find(p=>!p.score);
      if (!pos) break;
      busy = pos;
      partial = null;
      showAnalysis();
      const result = await engine.search(pos, Number($('depth').value), info => {
        partial = info;
        if (current() === pos && performance.now()-lastRefresh >= 100) {
          lastRefresh = performance.now();
          showAnalysis();
        }
      }, pos !== current() && pos !== positions[cursor-1]);
      if (id !== generation) return;
      pos.score = result;
      if(branch.length&&pos===branch.at(-1))gradeVariation(pos,branch.length>1?branch.at(-2):positions[cursor]);
      paintChart();
      publishReviewGrades();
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
      publishReviewGrades();
    }
  }
}

$('start').onclick = () => go(0);
$('prev').onclick = back;
$('next').onclick = () => go(cursor+1);
$('end').onclick = () => go(positions.length-1);
$('reset').onclick = () => go(cursor);
$('flip').onclick = () => { flipped = !flipped; drawBoard(); };
$('fullscreen').onclick=()=>{const el=document.querySelector('.play'); if(!document.fullscreenElement)el.requestFullscreen?.(); else document.exitFullscreen?.();};
$('autoplay').onclick=()=>{if(autoTimer){clearInterval(autoTimer);autoTimer=null;$('autoplay').textContent='▶ Play';}else{$('autoplay').textContent='⏸ Pause';autoTimer=setInterval(()=>{if(cursor>=positions.length-1){clearInterval(autoTimer);autoTimer=null;$('autoplay').textContent='▶ Play';}else go(cursor+1);},900);}};
$('settings').onclick=()=>{$('arrows-setting').checked=prefs.arrows;$('hide-arrows-setting').checked=prefs.hideArrows;$('arrows-setting').disabled=prefs.hideArrows;$('hide-panel-setting').checked=prefs.hidePanel;$('animation-setting').checked=prefs.animation;$('sound-setting').checked=prefs.sound;$('settings-dialog').showModal();};
$('settings-close').onclick=()=>$('settings-dialog').close();
for(const [id,key] of [['arrows-setting','arrows'],['hide-arrows-setting','hideArrows'],['hide-panel-setting','hidePanel'],['animation-setting','animation'],['sound-setting','sound']])$(id).onchange=()=>{prefs[key]=$(id).checked;$('arrows-setting').disabled=prefs.hideArrows;savePrefs();drawBoard();};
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
$('date').max = month();
function updateProviderFields() {
  const lichess = !watching && $('platform').value === 'lichess';
  $('user-label').firstChild.textContent = lichess ? 'Lichess username' : 'Chess.com username';
  $('user').placeholder = lichess ? 'Lichess username' : 'Chess.com username';
  $('user').maxLength = lichess ? 30 : 50;
}
$('platform').onchange = updateProviderFields;
function report(e) {
  console.error('[Chess Reviewer]', e?.stack || e);
  $('error').textContent = e?.message || String(e);
}
function openDialog(mode=false) {
  ++lookupId;
  watching = mode;
  $('platform-label').hidden = mode;
  if (mode) $('platform').value = 'chesscom';
  updateProviderFields();
  $('dialog-title').textContent = mode ? 'Watch finished games' : 'Import game';
  $('manual').hidden = $('date-label').hidden = $('date').disabled = mode;
  $('search').textContent = mode ? 'Start watching' : 'Find games';
  $('hint').textContent = mode ? 'Open a background review when Chess.com shows a game result. Check the public archive every minute as a fallback. Refresh existing play tabs after installing.' :
    'Search all finished games by username, narrow to a UTC month, or import a PGN.';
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
function showGames(games, user, provider='chesscom') {
  const list = $('list');
  list.replaceChildren();
  if (!games.length) {
    list.textContent = 'No finished standard games found for that player. Try a different month or import a PGN.';
    return;
  }
  const filter = document.createElement('input');
  filter.placeholder = 'Filter by opponent, game ID or game URL';
  filter.setAttribute('aria-label', filter.placeholder);
  const rows = document.createElement('div');
  rows.style.display = 'grid';
  let shown=100;
  const more=button('Show more games',()=>{shown+=100;render();});
  const render = () => {
    const q = filter.value.trim().toLowerCase().replace(/^https?:.*\/(\d+)\/?(?:[?#].*)?$/, '$1');
    const matches = games.filter(g => (g.white+' '+g.black+' '+g.id).toLowerCase().includes(q));
    rows.replaceChildren(...matches.slice(0,shown).map(g => {
      const when = new Date(g.end*1000).toLocaleString();
      const pair = g.white+' vs '+g.black;
      const source = provider === 'lichess' ? 'Lichess' : 'Chess.com';
      return button(pair+' · '+when, () => imported(g.pgn,source+' · '+g.id,g.black.toLowerCase() === user.toLowerCase()));
    }));
    if (!matches.length) rows.textContent = 'No match in this archive.';
    more.hidden=matches.length<=shown;
  };
  filter.oninput = () => {shown=100;render();};
  list.append(filter,rows,more);
  render();
}
$('lookup').onsubmit = async e => {
  e.preventDefault();
  const id = ++lookupId;
  $('error').textContent = '';
  $('search').disabled = true;
  try {
    const provider = watching ? 'chesscom' : $('platform').value;
    const user = provider === 'lichess' ? lichessUsername($('user').value) : username($('user').value);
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
      const games = await gamesFor(user,$('date').value,provider);
      if (id === lookupId) showGames(games,user,provider);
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
  return recent?.find(g => String(g.id) === String(archiveID));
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


