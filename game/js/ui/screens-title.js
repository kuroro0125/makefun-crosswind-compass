// Title screen over a live auto-playing demo board, with the main menu.
import { CONTRACTS } from '../data/contracts.js';
import { TITLE_TAGLINE } from '../data/lines.js';
import { RANKS } from '../data/ranks.js';
import { createGame, currentCard, place } from '../systems/game.js';
import { bestPlacements } from '../systems/potential.js';
import { renderPlainBoard } from './board.js';
import { esc } from './hud.js';

export function rankTitle(save) {
  const wins = save.wins || 0;
  let title = RANKS.length ? RANKS[0].title : 'Ledger Keeper';
  for (const r of RANKS) if (wins >= r.minWins) title = r.title;
  return title;
}

function greedyStep(state) {
  const card = currentCard(state);
  if (!card || state.phase !== 'playing') return false;
  const best = bestPlacements(state.board, card, state.contract);
  if (!best.length) return false;
  place(state, best[0].idx);
  return true;
}

// titleScreen(save, cb, opts{shot}) -> element with _cleanup().
// cb: {onContinue, onMap, onDaily, onFree, onLedger, onHelp}
export function titleScreen(save, cb = {}, opts = {}) {
  const el = document.createElement('div');
  el.className = 'screen';

  // Live demo board behind the veil: a real greedy game, auto-placing.
  const demoContract = CONTRACTS[Math.min(7, CONTRACTS.length - 1)];
  let demo = createGame(demoContract, 'title-demo');
  const demoHost = document.createElement('div');
  demoHost.className = 'title-demo';
  const drawDemo = () => renderPlainBoard(demoHost, demo.board, { className: 'board-grid', fullFace: true });
  const prefill = opts.shot ? 15 : 9;
  for (let i = 0; i < prefill; i++) greedyStep(demo);
  drawDemo();
  el.appendChild(demoHost);
  const veil = document.createElement('div');
  veil.className = 'title-veil';
  el.appendChild(veil);

  let timer = null;
  if (!opts.shot) {
    timer = setInterval(() => {
      if (demo.phase !== 'playing' || !greedyStep(demo)) {
        demo = createGame(demoContract, `title-demo-${Date.now() % 100000}`);
        for (let i = 0; i < 6; i++) greedyStep(demo);
      }
      drawDemo();
    }, 1100);
  }
  el._cleanup = () => { if (timer) clearInterval(timer); };

  const unlocked = Math.max(1, Math.min(CONTRACTS.length, save.unlocked || 1));
  const nextContract = CONTRACTS[unlocked - 1];
  const cleared = Object.keys(save.stars || {}).filter((k) => save.stars[k] > 0).length;

  const content = document.createElement('div');
  content.className = 'title-content';
  content.innerHTML = `
    <div class="title-rose">✦</div>
    <h1 class="game-title">CROSSWIND<br><span class="thin">COMPASS</span></h1>
    <p class="tagline">${esc(TITLE_TAGLINE)}</p>
    <p class="title-meta">Keeper rank: <b>${esc(rankTitle(save))}</b> ·
      <b>${save.wins || 0}</b> wins · <b>${cleared}/16</b> contracts cleared</p>`;
  const menu = document.createElement('div');
  menu.className = 'title-menu';
  const items = [
    [`Continue — Contract ${nextContract.n}`, nextContract.harbour, cb.onContinue, true],
    ['Contract Map', '16 harbours, 4 chapters', cb.onMap, false],
    ['Daily Crossing', 'one seeded duel a day', cb.onDaily, false],
    ['Free Sail', 'a fresh random harbour', cb.onFree, false],
    ['Harbour Ledger', 'tallies, best boards, honours', cb.onLedger, false],
    ['How to Play', 'lines, discards, crosswinds', cb.onHelp, false],
  ];
  for (const [label, hint, fn, primary] of items) {
    const b = document.createElement('button');
    b.className = 'btn' + (primary ? ' primary' : '');
    b.innerHTML = `<span>${esc(label)}</span><span class="hint">${esc(hint)}</span>`;
    b.addEventListener('click', () => fn && fn());
    menu.appendChild(b);
  }
  content.appendChild(menu);
  const foot = document.createElement('div');
  foot.className = 'title-foot';
  foot.textContent = 'Place each card so all 12 lines become poker hands. Diagonals score half — mind the crosswind.';
  content.appendChild(foot);
  el.appendChild(content);
  return el;
}
