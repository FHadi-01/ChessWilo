// Captures completed Chess.com games and shows analysis badges on the post-game board.
// No engine suggestions or move grades are shown while a game is in progress.
(() => {
  let sent = '', timer, enabled = false, gradesByGame = {};
  let clickedPly = null, clickedGame = '';
  let observed = false;
  const visible = el => el && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
  const gameId = () => location.pathname.match(/(?:^|\/)(?:game\/live|play\/game|live\/game)\/(\d+)(?:\/|$)/)?.[1];
  const captureRoute = () => /^\/(?:game\/live|play\/game|live\/game)\/\d+\/?$/.test(location.pathname);
  function notation(node) {
    const copy = node.cloneNode(true);
    for (const el of copy.querySelectorAll('[data-figurine]')) {
      const letter = el.getAttribute('data-figurine');
      if (/^[KQRBN]$/i.test(letter)) el.replaceWith(letter.toUpperCase());
    }
    for (const el of copy.querySelectorAll('svg,.move-time,.move-number,.annotation')) el.remove();
    return copy.textContent.replace(/^\s*\d+\.+/, '').replace(/[\s!?]/g, '').replace(/0/g, 'O');
  }
  function moveNodes() {
    const container = [...document.querySelectorAll('wc-simple-move-list, wc-move-list, .move-list, .move-list-wrapper, .vertical-move-list')].find(visible);
    if (!container) return [];
    let nodes = [...container.querySelectorAll('.node[data-ply], .move[data-ply]')];
    if (!nodes.length) nodes = [...container.querySelectorAll('.node.white, .node.black')];
    return nodes.length <= 800 ? nodes : [];
  }
  function readMoves(nodes = moveNodes()) {
    if (!nodes.length) return;
    const first = Number(nodes[0].dataset.ply || 0);
    if (first > 1) return;
    const moves = [];
    for (const [i,node] of nodes.entries()) {
      if (node.dataset.ply && Number(node.dataset.ply) !== first+i) return;
      if (node.classList.contains(i%2 ? 'white' : 'black')) return;
      const san = notation(node);
      if (!/^(?:O-O(?:-O)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?)[+#]?$/.test(san)) return;
      moves.push(san);
    }
    return moves;
  }
  function currentPly(nodes) {
    const id=gameId();
    if(clickedGame===id&&clickedPly!=null)return clickedPly;
    const selected = nodes.findIndex(node => node.matches('.selected,.current,.active,[aria-current="true"],[aria-selected="true"]') ||
      node.querySelector('.selected,.current,.active,[aria-current="true"],[aria-selected="true"]'));
    if (selected < 0) return nodes.length;
    const ply = Number(nodes[selected].dataset.ply);
    return Number.isFinite(ply) && ply > 0 ? ply : selected + 1;
  }
  function coordinate(el) {
    const data = el.dataset?.square || el.dataset?.coord || el.getAttribute('data-square') || el.getAttribute('data-coord');
    if (/^[a-h][1-8]$/.test(data || '')) return data;
    for (const name of el.classList || []) {
      const match = /^square-([1-8])([1-8])$/.exec(name);
      if (match) return 'abcdefgh'[Number(match[1])-1] + match[2];
      const algebraic = /^square-([a-h][1-8])$/.exec(name);
      if (algebraic) return algebraic[1];
    }
    return '';
  }
  function squareElement(board, square) {
    const roots = [board, board.shadowRoot].filter(Boolean);
    for (const root of roots) {
      const nodes = root.querySelectorAll('[data-square],[data-coord],.square-55d63,[class*="square-"]');
      for (const node of nodes) {
        if (coordinate(node) !== square) continue;
        return node.matches('.square-55d63,[data-square],[data-coord]') ? node :
          node.closest('.square-55d63,[data-square],[data-coord]') || node;
      }
    }
    return null;
  }
  function removeBadge() {
    document.querySelectorAll('.chess-review-move-grade').forEach(node => node.remove());
  }
  function drawGrade(id, board, nodes) {
    const entries = gradesByGame[id];
    const ply = currentPly(nodes);
    const grade = entries?.find(move => move.ply === ply);
    const square = grade?.to && squareElement(board, grade.to);
    if (!grade || !square) { removeBadge(); return; }

    let badge = board.querySelector('.chess-review-move-grade');
    const key = `${id}:${ply}:${grade.name}:${grade.to}`;
    if (badge?.dataset.key !== key || badge.parentElement !== board) {
      removeBadge();
      badge = document.createElement('span');
      badge.className = 'chess-review-move-grade';
      badge.dataset.key = key;
      badge.setAttribute('aria-label', `${grade.name} move ${grade.san || ''}; evaluation ${grade.evaluation || ''}`);
      badge.title = `${grade.name} � ${grade.san || ''} � ${grade.evaluation || ''}`;
      const colors = {best:'#80bc43',excellent:'#65ae4a',good:'#83b95e',great:'#658fb8',brilliant:'#22bda9',book:'#bd8a64',inaccuracy:'#e0bd3d',mistake:'#ed9943',miss:'#e46161',bad:'#df443e'};
      badge.textContent = grade.icon || '?';
      Object.assign(badge.style, {
        position:'absolute', zIndex:'2147483647', display:'grid', placeItems:'center',
        border:'2px solid #f4f4ec', borderRadius:'50%', color:grade.className==='inaccuracy'?'#191919':'#fff',
        background:colors[grade.className]||'#69777b', font:'900 15px/1 system-ui,sans-serif',
        boxShadow:'0 2px 7px #0009', textShadow:grade.className==='inaccuracy'?'none':'0 1px 2px #0009',
        pointerEvents:'none', userSelect:'none', opacity:'0.97'
      });
      board.append(badge);
    }
    if (getComputedStyle(board).position === 'static') board.style.position = 'relative';
    const boardRect=board.getBoundingClientRect(), squareRect=square.getBoundingClientRect();
    const size=Math.max(20,Math.min(34,squareRect.width*.31));
    badge.style.width=`${size}px`; badge.style.height=`${size}px`;
    badge.style.fontSize=`${Math.max(11,Math.min(17,size*.53))}px`;
    badge.style.left=`${squareRect.right-boardRect.left-size*.65}px`;
    badge.style.top=`${squareRect.top-boardRect.top-size*.28}px`;
  }
  async function inspect() {
    const id = gameId();
    if (!id) { removeBadge(); return; }
    const board = document.querySelector('wc-chess-board, chess-board, .board-layout-chessboard .board');
    if (!board) return;
    if (enabled && captureRoute() && sent !== id) {
      const dialog = [...document.querySelectorAll('[class*="game-over-modal"],[data-cy="game-over-modal"],[role="dialog"]')].find(el =>
        visible(el) && /\b(you won|you lost|white won|black won|game drawn|draw by|drawn by|stalemate|1-0|0-1|1\/2-1\/2)\b/i.test(el.innerText));
      if (dialog) {
        const userAt = side => document.querySelector('#player-' + side + ' .user-username-component, .player-' + side + ' .user-username-component, #player-' + side + ' [data-username], .player-' + side + ' [data-username]');
        const name = el => (el?.dataset.username || el?.innerText || '').trim();
        const top = name(userAt('top')), bottom = name(userAt('bottom'));
        if (top && bottom) {
          const flip = board.classList.contains('flipped');
          const white = flip ? top : bottom, black = flip ? bottom : top;
          const label = dialog.innerText;
          const result = /draw|stalemate|1\/2-1\/2/i.test(label) ? '1/2-1/2' :
            /white won|1-0/i.test(label) ? '1-0' : /black won|0-1/i.test(label) ? '0-1' :
            /you won/i.test(label) !== flip ? '1-0' : '0-1';
          const nodes=moveNodes(), moves = readMoves(nodes);
          if (moves) {
            sent = id;
            try {
              const response = await chrome.runtime.sendMessage({type:'finished', id, white, black, result, moves});
              if (!response?.ok) sent = '';
            } catch { sent = ''; }
          }
        }
      }
    }
    const nodes=moveNodes();
    if (gradesByGame[id] && nodes.length) drawGrade(id,board,nodes);
    else removeBadge();
  }
  function schedule() {
    if (!timer) timer = setTimeout(() => { timer = null; inspect(); }, 250);
  }
  document.addEventListener('click',event=>{
    const node=event.target.closest?.('.node[data-ply],.move[data-ply],.node.white,.node.black');
    const list=node?.closest('wc-simple-move-list,wc-move-list,.move-list,.move-list-wrapper,.vertical-move-list');
    if(node&&list){
      const nodes=moveNodes(),index=nodes.indexOf(node),ply=Number(node.dataset.ply);
      clickedPly=Number.isFinite(ply)&&ply>0?ply:index>=0?index+1:null;
      clickedGame=gameId();
    }else{clickedPly=null;clickedGame='';}
    schedule();
  },true);
  const observer = new MutationObserver(schedule);
  function observe() {
    if (observed || !document.body) return;
    observer.observe(document.body, {childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','data-ply','aria-current','aria-selected']});
    observed = true;
  }
  chrome.storage.onChanged.addListener((changes,area) => {
    if (area !== 'local') return;
    if (changes.watch) enabled=!!changes.watch.newValue;
    if (changes.reviewGrades) gradesByGame=changes.reviewGrades.newValue||{};
    schedule();
  });
  chrome.storage.local.get(['watch','reviewGrades']).then(({watch,reviewGrades}) => {
    enabled=!!watch; gradesByGame=reviewGrades||{}; observe(); schedule();
  });
  if (document.body) observe();
  else document.addEventListener('DOMContentLoaded',observe,{once:true});
})();

