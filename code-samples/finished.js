// Isolated content script. Only inspect the move list after a visible result.
// Chess.com can change its markup. Skip ambiguous games and let the archive catch up.
(() => {
  let sent = '', timer, enabled = false;
  const visible = el => el && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
  function notation(node) {
    const copy = node.cloneNode(true);
    for (const el of copy.querySelectorAll('[data-figurine]')) {
      const letter = el.getAttribute('data-figurine');
      if (/^[KQRBN]$/i.test(letter)) el.replaceWith(letter.toUpperCase());
    }
    for (const el of copy.querySelectorAll('svg,.move-time,.move-number,.annotation')) el.remove();
    return copy.textContent.replace(/^\s*\d+\.+/, '').replace(/[\s!?]/g, '').replace(/0/g, 'O');
  }
  function readMoves() {
    const container = [...document.querySelectorAll('wc-simple-move-list, wc-move-list, .move-list, .move-list-wrapper, .vertical-move-list')].find(visible);
    if (!container) return;
    let nodes = [...container.querySelectorAll('.node[data-ply], .move[data-ply]')];
    if (!nodes.length) nodes = [...container.querySelectorAll('.node.white, .node.black')];
    if (!nodes.length || nodes.length > 800) return;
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
  async function inspect() {
    const id = location.pathname.match(/^\/(?:game\/live|play\/game|live\/game)\/(\d+)\/?$/)?.[1];
    if (!enabled || !id || sent === id) return;
    const dialog = [...document.querySelectorAll('[class*="game-over-modal"],[data-cy="game-over-modal"],[role="dialog"]')].find(el =>
      visible(el) && /\b(you won|you lost|white won|black won|game drawn|draw by|drawn by|stalemate|1-0|0-1|1\/2-1\/2)\b/i.test(el.innerText));
    if (!dialog) return;
    const userAt = side => document.querySelector('#player-' + side + ' .user-username-component, .player-' + side + ' .user-username-component, #player-' + side + ' [data-username], .player-' + side + ' [data-username]');
    const name = el => (el?.dataset.username || el?.innerText || '').trim();
    const top = name(userAt('top')), bottom = name(userAt('bottom'));
    const board = document.querySelector('wc-chess-board, chess-board, .board-layout-chessboard .board');
    if (!board || !top || !bottom) return;
    const flip = board.classList.contains('flipped');
    const white = flip ? top : bottom, black = flip ? bottom : top;
    const label = dialog.innerText;
    const result = /draw|stalemate|1\/2-1\/2/i.test(label) ? '1/2-1/2' :
      /white won|1-0/i.test(label) ? '1-0' : /black won|0-1/i.test(label) ? '0-1' :
      /you won/i.test(label) !== flip ? '1-0' : '0-1';
    const moves = readMoves();
    if (!moves) return;
    sent = id;
    try {
      const response = await chrome.runtime.sendMessage({type:'finished', id, white, black, result, moves});
      if (!response?.ok) sent = '';
    } catch { observer.disconnect(); }
  }
  function schedule() {
    if (!timer) timer = setTimeout(() => { timer = null; inspect(); }, 450);
  }
  const observer = new MutationObserver(schedule);
  function toggle(watch) {
    enabled = !!watch;
    observer.disconnect();
    if (!enabled) return;
    observer.observe(document.body, {childList:true,subtree:true,characterData:true});
    schedule();
  }
  chrome.storage.onChanged.addListener(changes => {
    if (changes.watch && !!changes.watch.oldValue !== !!changes.watch.newValue) toggle(changes.watch.newValue);
  });
  chrome.storage.local.get('watch').then(({watch}) => toggle(watch));
})();
