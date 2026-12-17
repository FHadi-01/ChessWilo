// Adds reviewed move badges and engine arrows to Chess.com's analysis board.
// The hidden extension frame runs Stockfish locally; no separate review tab opens.
(() => {
  let sent = '', timer, enabled = false, gradesByGame = {};
  let clickedPly = null, clickedGame = '', observed = false, frameGame = '', requestGame = '', retryReviewAt = 0;
  const visible = el => el && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
  const gameId = () => location.pathname.match(/(?:^|\/)(?:analysis\/game\/live|game\/live|play\/game|live\/game)\/(\d+)(?:\/|$)/)?.[1];
  const analysisRoute = () => /^\/analysis\/game\/live\/\d+(?:\/|$)/.test(location.pathname);
  const captureRoute = () => /^\/(?:game\/live|play\/game|live\/game)\/\d+\/?$/.test(location.pathname);
  const moveSelector = '.node[data-ply],.move[data-ply],.node.white-move,.node.black-move,.node.white,.node.black';
  const listSelector = 'wc-simple-move-list,wc-move-list,.move-list,.move-list-wrapper,.vertical-move-list';
  function deepQuery(selector, root = document) {
    const found = [], visited = new Set();
    const scan = scope => {
      if (!scope || visited.has(scope)) return;
      visited.add(scope);
      found.push(...scope.querySelectorAll(selector));
      for (const el of scope.querySelectorAll('*')) {
        if (el.shadowRoot) scan(el.shadowRoot);
        if (el.tagName === 'SLOT') for (const assigned of el.assignedElements({flatten:true})) scan(assigned);
      }
    };
    scan(root);
    return [...new Set(found)];
  }
  function boardNode() {
    return deepQuery('wc-chess-board,chess-board,.board-layout-chessboard .board').find(visible) || null;
  }
  function moveNodes() {
    const containers = deepQuery(listSelector).filter(visible);
    for (const container of containers) {
      const nodes = deepQuery(moveSelector, container).filter(visible);
      if (nodes.length && nodes.length <= 800) return nodes;
    }
    return [];
  }
  function notation(node) {
    const copy = node.cloneNode(true);
    for (const el of copy.querySelectorAll('[data-figurine]')) {
      const letter = el.getAttribute('data-figurine');
      if (/^[KQRBN]$/i.test(letter)) el.replaceWith(letter.toUpperCase());
    }
    for (const el of copy.querySelectorAll('svg,.move-time,.move-number,.annotation')) el.remove();
    return copy.textContent.replace(/^\s*\d+\.+/, '').replace(/[\s!?]/g, '').replace(/0/g, 'O');
  }
  function readMoves(nodes = moveNodes()) {
    if (!nodes.length) return;
    const first = Number(nodes[0].dataset.ply || 0), moves = [];
    if (first > 1) return;
    for (const [i,node] of nodes.entries()) {
      if (node.dataset.ply && Number(node.dataset.ply) !== first+i) return;
      if (node.classList.contains(i%2 ? 'white-move' : 'black-move')) return;
      const san = notation(node);
      if (!/^(?:O-O(?:-O)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?)[+#]?$/.test(san)) return;
      moves.push(san);
    }
    return moves;
  }
  function currentPly(nodes) {
    const id = gameId();
    if (clickedGame === id && clickedPly != null) return clickedPly;
    const selected = nodes.findIndex(node => node.matches('.selected,.current,.active,[aria-current="true"],[aria-selected="true"]') ||
      deepQuery('.selected,.current,.active,[aria-current="true"],[aria-selected="true"]', node).length);
    if (selected < 0) return nodes.length;
    const ply = Number(nodes[selected].dataset.ply);
    return Number.isFinite(ply) && ply > 0 ? ply : selected+1;
  }
  function squareCoordinate(el) {
    const data = el.dataset?.square || el.dataset?.coord || el.getAttribute('data-square') || el.getAttribute('data-coord');
    if (/^[a-h][1-8]$/.test(data || '')) return data;
    for (const name of el.classList || []) {
      const algebraic = /^square-([a-h][1-8])$/.exec(name);
      if (algebraic) return algebraic[1];
      const pair = /^square-([1-8])([1-8])$/.exec(name);
      if (pair) return 'abcdefgh'[Number(pair[1])-1]+pair[2];
    }
    return '';
  }
  function boardFlipped(board) {
    return board.classList.contains('flipped') || board.classList.contains('flipped-board') || board.dataset.orientation === 'black';
  }
  function squareRect(board, square) {
    const squares = deepQuery('[data-square],[data-coord],.square-55d63,[class*="square-"]', board);
    const direct = squares.find(el => squareCoordinate(el) === square);
    if (direct) return direct.getBoundingClientRect();
    const rect = board.getBoundingClientRect(), file = 'abcdefgh'.indexOf(square[0]), rank = Number(square[1]);
    if (!rect.width || !rect.height) return null;
    const flipped = boardFlipped(board), col = flipped ? 7-file : file, row = flipped ? rank-1 : 8-rank;
    const side = Math.min(rect.width, rect.height)/8;
    return new DOMRect(rect.left+col*side, rect.top+row*side, side, side);
  }
  function removeOverlays() {
    document.querySelectorAll('.chess-review-move-grade,.chess-review-analysis-arrows').forEach(node => node.remove());
  }
  const colors = {best:'#81b64c',excellent:'#69a842',good:'#90bd5b',great:'#658fb8',brilliant:'#22bda9',book:'#bd8a64',inaccuracy:'#e0bd3d',mistake:'#ed9943',miss:'#e46161',bad:'#df443e'};
  function drawGrade(id, board, nodes) {
    const ply = currentPly(nodes), grade = gradesByGame[id]?.find(move => move.ply === ply);
    const rect = grade?.to && squareRect(board, grade.to);
    if (!grade || !rect) { document.querySelector('.chess-review-move-grade')?.remove(); return; }
    let badge = document.querySelector('.chess-review-move-grade');
    if (!badge || badge.dataset.key !== `${id}:${ply}:${grade.name}:${grade.to}`) {
      badge?.remove(); badge = document.createElement('span');
      badge.className = 'chess-review-move-grade';
      badge.dataset.key = `${id}:${ply}:${grade.name}:${grade.to}`;
      badge.textContent = grade.icon || '?';
      badge.setAttribute('aria-label', `${grade.name} move ${grade.san || ''}; evaluation ${grade.evaluation || ''}`);
      badge.title = `${grade.name} � ${grade.san || ''} � ${grade.evaluation || ''}`;
      Object.assign(badge.style, {position:'fixed',zIndex:'2147483647',display:'grid',placeItems:'center',border:'2px solid #f4f4ec',borderRadius:'50%',color:grade.className==='inaccuracy'?'#191919':'#fff',background:colors[grade.className]||'#69777b',font:'900 15px/1 system-ui,sans-serif',boxShadow:'0 2px 7px #0009',textShadow:grade.className==='inaccuracy'?'none':'0 1px 2px #0009',pointerEvents:'none',userSelect:'none'});
      document.documentElement.append(badge);
    }
    const size = Math.max(20,Math.min(34,rect.width*.31));
    badge.style.width = `${size}px`; badge.style.height = `${size}px`;
    badge.style.fontSize = `${Math.max(11,Math.min(17,size*.53))}px`;
    badge.style.left = `${rect.right-size*.65}px`; badge.style.top = `${rect.top-size*.28}px`;
  }
  function drawArrows(id, board, nodes) {
    document.querySelector('.chess-review-analysis-arrows')?.remove();
    const ply = currentPly(nodes), candidates = gradesByGame[id]?.find(move => move.ply === ply)?.candidates || [];
    const boardRect = board.getBoundingClientRect();
    if (!candidates.length || !boardRect.width || !boardRect.height) return;
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.classList.add('chess-review-analysis-arrows');
    Object.assign(svg.style,{position:'fixed',inset:'0',width:'100vw',height:'100vh',zIndex:'2147483646',pointerEvents:'none',overflow:'visible'});
    svg.setAttribute('viewBox',`0 0 ${innerWidth} ${innerHeight}`);
    const flipped = boardFlipped(board), side = Math.min(boardRect.width,boardRect.height)/8, colorsForMove=['#81b64c','#f0c14b','#df5a4d'];
    for (const [i,uci] of candidates.slice(0,3).entries()) {
      if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(uci)) continue;
      const point = square => {
        const file='abcdefgh'.indexOf(square[0]),rank=Number(square[1]);
        const col=flipped?7-file:file,row=flipped?rank-1:8-rank;
        return [boardRect.left+col*side+side/2,boardRect.top+row*side+side/2];
      };
      const [x1,y1]=point(uci.slice(0,2)),[x2,y2]=point(uci.slice(2,4));
      const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy)||1, ux=dx/len,uy=dy/len;
      const color=colorsForMove[i], endX=x2-ux*side*.23,endY=y2-uy*side*.23,head=side*.3,wide=side*.2;
      const line=document.createElementNS(svg.namespaceURI,'path');
      line.setAttribute('d',`M ${x1} ${y1} L ${endX} ${endY}`);line.setAttribute('stroke',color);line.setAttribute('stroke-width',String(Math.max(7,side*.15)));line.setAttribute('stroke-linecap','round');line.setAttribute('opacity','.36');svg.append(line);
      const tip=document.createElementNS(svg.namespaceURI,'path');
      tip.setAttribute('d',`M ${x2} ${y2} L ${x2-ux*head-uy*wide} ${y2-uy*head+ux*wide} L ${x2-ux*head+uy*wide} ${y2-uy*head-ux*wide} Z`);tip.setAttribute('fill',color);tip.setAttribute('opacity','.42');svg.append(tip);
      const marker=document.createElementNS(svg.namespaceURI,'circle');marker.setAttribute('cx',x2);marker.setAttribute('cy',y2);marker.setAttribute('r',String(Math.max(9,side*.14)));marker.setAttribute('fill',color);marker.setAttribute('fill-opacity','.58');svg.append(marker);
      const number=document.createElementNS(svg.namespaceURI,'text');number.setAttribute('x',x2);number.setAttribute('y',y2+side*.055);number.setAttribute('text-anchor','middle');number.setAttribute('font-size',String(Math.max(10,side*.16)));number.setAttribute('font-weight','800');number.setAttribute('fill','#262421');number.textContent=String(i+1);svg.append(number);
    }
    document.documentElement.append(svg);
  }
  async function startEmbeddedReview(id, moves) {
    if (!analysisRoute() || !id || frameGame === id || requestGame === id || Date.now() < retryReviewAt) return;
    requestGame = id;
    try {
      const reply = await chrome.runtime.sendMessage({type:'review_current',id,moves});
      if (!reply?.ok || !analysisRoute() || gameId() !== id || frameGame === id) { retryReviewAt=Date.now()+15000; return; }
      const frame = document.createElement('iframe');
      frame.title = 'Chess Reviewer background analysis';
      frame.setAttribute('aria-hidden','true');
      Object.assign(frame.style,{position:'fixed',left:'-2px',top:'0',width:'1px',height:'1px',opacity:'0',border:'0',pointerEvents:'none'});
      frame.src = chrome.runtime.getURL(`index.html?game=${encodeURIComponent(id)}&embed=1`);
      document.documentElement.append(frame);
      frameGame = id;
    } catch (error) { console.warn('[Chess Reviewer] Could not start in-page analysis',error); }
    finally { if (requestGame === id) requestGame = ''; }
  }
  async function inspect() {
    const id = gameId();
    if (!id) { removeOverlays(); return; }
    const board = boardNode();
    if (!board) return;
    const nodes = moveNodes();
    if (analysisRoute()) {
      const moves = readMoves(nodes);
      if (moves?.length) startEmbeddedReview(id,moves);
    }
    if (enabled && captureRoute() && sent !== id) {
      const dialog = deepQuery('[class*="game-over-modal"],[data-cy="game-over-modal"],[role="dialog"]').find(el => visible(el) &&
        /\b(you won|you lost|white won|black won|game drawn|draw by|drawn by|stalemate|1-0|0-1|1\/2-1\/2)\b/i.test(el.innerText));
      if (dialog) {
        const userAt = side => deepQuery(`#player-${side} .user-username-component,.player-${side} .user-username-component,#player-${side} [data-username],.player-${side} [data-username]`).find(visible);
        const name = el => (el?.dataset.username || el?.innerText || '').trim();
        const top = name(userAt('top')), bottom = name(userAt('bottom'));
        if (top && bottom) {
          const flip = boardFlipped(board), white = flip ? top : bottom, black = flip ? bottom : top, label = dialog.innerText;
          const result = /draw|stalemate|1\/2-1\/2/i.test(label) ? '1/2-1/2' : /white won|1-0/i.test(label) ? '1-0' : /black won|0-1/i.test(label) ? '0-1' : /you won/i.test(label) !== flip ? '1-0' : '0-1';
          const moves = readMoves();
          if (moves) {
            sent = id;
            try { const response = await chrome.runtime.sendMessage({type:'finished',id,white,black,result,moves}); if (!response?.ok) sent=''; }
            catch { sent=''; }
          }
        }
      }
    }
    if (gradesByGame[id] && nodes.length) { drawGrade(id,board,nodes); drawArrows(id,board,nodes); }
    else { document.querySelector('.chess-review-move-grade')?.remove(); document.querySelector('.chess-review-analysis-arrows')?.remove(); }
  }
  function schedule() {
    if (!timer) timer = setTimeout(() => { timer=null; inspect(); },250);
  }
  document.addEventListener('click',event=>{
    const node = event.composedPath().find(el => el instanceof Element && el.matches(moveSelector));
    if (node) {
      const nodes=moveNodes(),index=nodes.indexOf(node),ply=Number(node.dataset.ply);
      clickedPly=Number.isFinite(ply)&&ply>0?ply:index>=0?index+1:null; clickedGame=gameId();
    } else { clickedPly=null; clickedGame=''; }
    schedule();
  },true);
  const observer = new MutationObserver(schedule);
  function observe() {
    if (observed || !document.body) return;
    observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','data-ply','aria-current','aria-selected']});
    observed=true;
  }
  chrome.storage.onChanged.addListener((changes,area)=>{
    if (area!=='local') return;
    if (changes.watch) enabled=!!changes.watch.newValue;
    if (changes.reviewGrades) gradesByGame=changes.reviewGrades.newValue||{};
    schedule();
  });
  chrome.storage.local.get(['watch','reviewGrades']).then(({watch,reviewGrades})=>{enabled=!!watch;gradesByGame=reviewGrades||{};observe();schedule();});
  if (document.body) observe(); else document.addEventListener('DOMContentLoaded',observe,{once:true});
})();

