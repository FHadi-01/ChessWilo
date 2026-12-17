import {Chess} from './vendor/chess.js';
import {gamesFor, month, username} from './archive.js';

const db = chrome.storage.local;
const alarm = 'archive';
const home = chrome.runtime.getURL('index.html');
const badge = text => chrome.action.setBadgeText({text});
let queue = Promise.resolve();
function serialize(fn) {
  const job = queue.then(fn);
  queue = job.catch(err => console.warn(err.message));
  return job;
}

async function publish(games, recent) {
  const history = [...games, ...recent.filter(g => !games.some(f => f.id === g.id))].slice(0,12);
  await db.set({recent: history, pending: games[0].id});
  await badge('NEW');
}

async function reviewCurrent(msg, sender) {
  const url = new URL(sender.url || '');
  const match = url.pathname.match(/^\/analysis\/game\/live\/(\d+)(?:\/|$)/);
  if (url.origin !== 'https://www.chess.com' || sender.frameId !== 0 || !match || match[1] !== String(msg.id)) return;
  const id = match[1];
  const {recent = [], watch} = await db.get(['recent','watch']);
  let game = recent.find(item => String(item.id) === id);
  if (!game && watch?.user) {
    const now = new Date();
    const dates = [month(now), month(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth()-1, 1)))];
    for (const date of dates) {
      try { game = (await gamesFor(watch.user, date)).find(item => String(item.id) === id); }
      catch (error) { if (date === dates[0]) console.warn('Chess.com archive lookup failed:', error.message); }
      if (game) break;
    }
    if (game) await db.set({recent:[game,...recent.filter(item=>String(item.id)!==id)].slice(0,12)});
  }
  if (!game && Array.isArray(msg.moves) && msg.moves.length > 0 && msg.moves.length <= 800) {
    const board = new Chess();
    try {
      for (const san of msg.moves) {
        if (typeof san !== 'string' || san.length > 10) throw Error('Invalid move');
        board.move(san, {strict:true});
      }
    } catch { return {ok:false}; }
    board.setHeader('Event','Chess.com Analysis');
    board.setHeader('White','White');
    board.setHeader('Black','Black');
    board.setHeader('Result','*');
    game = {id, white:'White', black:'Black', pgn:board.pgn(), end:Math.floor(Date.now()/1000), local:true};
    await db.set({recent:[game,...recent.filter(item=>String(item.id)!==id)].slice(0,12)});
  }
  return game ? {ok:true} : {ok:false};
}

// Validate the sender, players and all moves before accepting a page result.
async function finished(msg, sender) {
  const url = new URL(sender.url);
  if (url.origin !== 'https://www.chess.com' || sender.frameId !== 0 ||
      !/^\/(game\/live|play\/game|live\/game)\/\d+\/?$/.test(url.pathname) ||
      url.pathname.split('/')[3] !== msg.id) return;
  const {watch, recent = []} = await db.get(['watch','recent']);
  if (!watch || recent.some(g => g.id === msg.id) || watch.seen.includes(msg.id)) return;
  const players = [username(msg.white), username(msg.black)];
  if (!players.includes(watch.user) || !['1-0','0-1','1/2-1/2'].includes(msg.result) ||
      !Array.isArray(msg.moves) || !msg.moves.length || msg.moves.length > 800) return;
  const game = new Chess();
  for (const san of msg.moves) {
    if (typeof san !== 'string' || san.length > 10) return;
    game.move(san, {strict:true});
  }
  game.setHeader('White',msg.white);
  game.setHeader('Black',msg.black);
  game.setHeader('Result',msg.result);
  await publish([{id:msg.id, white:msg.white, black:msg.black, pgn:game.pgn(),
    end:Math.floor(Date.now()/1000), local:true}], recent);
  await db.set({watch:{...watch, seen:[msg.id,...watch.seen].slice(0,100)}});
}

async function check() {
  const {watch} = await db.get('watch');
  if (!watch || watch.retry > Date.now()) return;
  try {
    const now = new Date();
    const games = await gamesFor(watch.user, month(now));
    // Allow for delayed publication across a UTC month boundary.
    if (now.getUTCDate() === 1 && now.getUTCHours() < 2) {
      games.push(...await gamesFor(watch.user, month(new Date(now - 86400000))));
    }
    const {recent = []} = await db.get('recent');
    const fresh = games.filter(g => g.end >= watch.since && !watch.seen.includes(g.id)
      && !recent.some(saved => saved.id === g.id));
    if (fresh.length) {
      await publish(fresh, recent);
      watch.since = fresh[0].end;
      watch.seen = [...fresh.map(g => g.id), ...watch.seen].slice(0,100);
    }
    await db.set({watch: {...watch, checked: Date.now(), error: '', retry: 0}});
  } catch (e) {
    await db.set({watch: {...watch, error: e.message, retry: Date.now() + 300000}});
    await badge('!');
  }
}
async function schedule() {
  const {watch, pending} = await db.get(['watch','pending']);
  if (watch && !await chrome.alarms.get(alarm)) {
    await chrome.alarms.create(alarm, {periodInMinutes: 1});
  }
  if (!watch) await chrome.alarms.clear(alarm);
  await chrome.action.setBadgeBackgroundColor({color:'#94e4ba'});
  await badge(pending ? 'NEW' : watch?.error ? '!' : '');
}
chrome.runtime.onInstalled.addListener(() => serialize(schedule));
chrome.runtime.onStartup.addListener(() => serialize(schedule));
chrome.alarms.onAlarm.addListener(a => {
  if (a.name === alarm) serialize(async () => { await check(); await schedule(); });
});
chrome.runtime.onMessage.addListener((msg, sender, respond) => {
  if (sender.id !== chrome.runtime.id) return;
  if (msg.type === 'finished') {
    serialize(() => finished(msg, sender)).then(() => respond({ok:true}), () => respond({ok:false}));
    return true;
  }
  if (msg.type === 'review_current') {
    serialize(() => reviewCurrent(msg, sender)).then(reply => respond(reply || {ok:false}), () => respond({ok:false}));
    return true;
  }
  if (!sender.url?.startsWith(home)) return;
  serialize(async () => {
    if (msg.type === 'watch') {
      const user = username(msg.user);
      const since = Math.floor(Date.now()/1000);
      const games = await gamesFor(user, month());
      await db.set({watch: {user, since, seen: games.slice(0,100).map(g => g.id), checked: Date.now()}, recent: games.slice(0,12)});
      await db.remove('pending');
    } else if (msg.type === 'grades') {
      const id=String(msg.id||'');
      if(!/^\d{3,}$/.test(id)||!Array.isArray(msg.moves)||!msg.moves.length||msg.moves.length>800)throw Error('Invalid review move grades.');
      const valid=msg.moves.every(m=>m&&Number.isInteger(m.ply)&&m.ply>=1&&m.ply<=800&&/^[a-h][1-8]$/.test(m.to)&&typeof m.name==='string'&&m.name.length<24&&typeof m.icon==='string'&&m.icon.length<8&&(!m.candidates||(Array.isArray(m.candidates)&&m.candidates.length<=3&&m.candidates.every(move=>typeof move==='string'&&/^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(move)))))&&new Set(msg.moves.map(m=>m.ply)).size===msg.moves.length;
      if(!valid)throw Error('Invalid review move grades.');
      const {reviewGrades={}}=await db.get('reviewGrades');
      const merged=new Map((reviewGrades[id]||[]).map(move=>[move.ply,move]));
      for(const move of msg.moves)merged.set(move.ply,move);
      const next={...reviewGrades,[id]:[...merged.values()].sort((a,b)=>a.ply-b.ply)};
      const ids=Object.keys(next);
      for(const old of ids.slice(0,Math.max(0,ids.length-20)))delete next[old];
      await db.set({reviewGrades:next});
    } else if (msg.type === 'stop') {
      await db.remove(['watch','pending','recent']);
    } else if (msg.type === 'seen' && (await db.get('pending')).pending === msg.id) {
      await db.remove('pending');
    }
    await schedule();
  }).then(() => respond({ok:true}), e => respond({error:e.message}));
  return true;
});
chrome.action.onClicked.addListener(async () => {
  const {pending} = await db.get('pending');
  const url = pending ? home + '?game=' + pending : home;
  const [open] = await chrome.runtime.getContexts({contextTypes:['TAB'], documentUrls:[url]});
  if (!open) return chrome.tabs.create({url});
  await chrome.windows.update(open.windowId, {focused:true});
  await chrome.tabs.update(open.tabId, {active:true});
});

