// Orchestration: screens, play loop, keyboard, saving, achievements, shot scenes.
import { CONTRACTS } from './data/contracts.js';
import { ACHIEVEMENTS } from './data/achievements.js';
import { PLACE_LINES, RIVAL_TAUNTS } from './data/lines.js';
import { LINES, cellCard, isPlayable } from './systems/board.js';
import { lineResult, tierFor, starsFor } from './systems/scoring.js';
import { bestPlacements } from './systems/potential.js';
import { createGame, currentCard, place, discard, undo } from './systems/game.js';
import { loadSave, storeSave, defaultSave } from './systems/save.js';
import { dailySeed, dailyContract, freeContract } from './systems/daily.js';
import { runSelfTests } from './systems/selftest.js';
import { renderBoard } from './ui/board.js';
import { renderTopBar, renderDuelBar, renderRivalPanel, renderRightPanel, esc } from './ui/hud.js';
import { titleScreen } from './ui/screens-title.js';
import { contractMap } from './ui/screens-map.js';
import { ledgerScreen } from './ui/screens-ledger.js';
import { helpScreen } from './ui/screens-help.js';
import { resultScreen } from './ui/screens-result.js';
import { audio } from './ui/audio.js';
import { initEffects, toast, floatScore, sparkleBurst } from './ui/effects.js';
import { cardCode } from './ui/cardface.js';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seedParam = params.get('seed');
const stage = document.getElementById('stage');

let save = shot ? defaultSave() : loadSave();
if (!save.settings) save.settings = { muted: false };
audio.setMuted(!!save.settings.muted);

let currentEl = null;
let helpReturn = null;
let G = null; // active play session
let scoreAnim = null;

function fitStage() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  stage.style.transform = `scale(${scale})`;
}
window.addEventListener('resize', fitStage);
fitStage();

function show(el) {
  if (currentEl && currentEl._cleanup) currentEl._cleanup();
  stage.querySelectorAll('.screen').forEach((n) => n.remove());
  currentEl = el;
  stage.appendChild(el);
  if (shot) requestAnimationFrame(() => { document.title = 'shot-ready'; });
}

function persist() {
  if (!shot) storeSave(save);
}

// ---------- navigation ----------
function goTitle() {
  G = null;
  show(titleScreen(save, {
    onContinue: () => {
      const n = Math.max(1, Math.min(CONTRACTS.length, save.unlocked || 1));
      startContract(CONTRACTS[n - 1], seedParam || CONTRACTS[n - 1].seed, 'campaign');
    },
    onMap: goMap,
    onDaily: startDaily,
    onFree: startFree,
    onLedger: () => show(ledgerScreen(save, { onBack: goTitle })),
    onHelp: () => { helpReturn = goTitle; show(helpScreen({ onBack: () => helpReturn && helpReturn() })); },
  }, { shot: shot === 'title' }));
}
function goMap() {
  G = null;
  show(contractMap(save, {
    onPick: (c) => startContract(c, seedParam || c.seed, 'campaign'),
    onDaily: startDaily,
    onFree: startFree,
    onBack: goTitle,
  }));
}
function startDaily() {
  const today = new Date();
  startContract(dailyContract(today), seedParam || dailySeed(today), 'daily');
}
function startFree() {
  const seed = seedParam || `free-${Date.now().toString(36)}`;
  startContract(freeContract(seed), seed, 'free');
}

// ---------- play session ----------
function startContract(contract, seed, mode) {
  const state = createGame(contract, seed);
  G = {
    state, contract, seed, mode,
    hoverIdx: null, cursorIdx: 12, log: [],
    displayScore: 0, displayRivalScore: 0,
    justPlaced: null, justPlacedRival: null,
    tauntBucket: 0, finishHandled: false,
  };
  pushLog(`${contract.harbour}: beat ${contract.rivalName}. ${contract.brief || ''}`);
  buildPlayScreen();
  renderPlay();
}

function pushLog(text, kind = '') {
  if (!G || !text) return;
  G.log.unshift({ text, kind });
  G.log = G.log.slice(0, 6);
}

let playEls = null;
function buildPlayScreen() {
  const el = document.createElement('div');
  el.className = 'screen';
  el.innerHTML = `
    <div id="topbar"></div>
    <div id="play-main">
      <div id="rival-panel"></div>
      <div id="board-wrap"><div id="duel-bar"></div><div id="board-host"></div></div>
      <div id="right-panel"></div>
    </div>`;
  show(el);
  playEls = {
    topbar: el.querySelector('#topbar'),
    duel: el.querySelector('#duel-bar'),
    rival: el.querySelector('#rival-panel'),
    board: el.querySelector('#board-host'),
    right: el.querySelector('#right-panel'),
  };
}

function renderPlay() {
  if (!G || !playEls) return;
  const { state } = G;
  renderTopBar(playEls.topbar, state, {
    muted: audio.isMuted(),
    onMute: toggleMute,
    onHelp: () => { helpReturn = () => { buildPlayScreen(); renderPlay(); };
      show(helpScreen({ onBack: () => helpReturn && helpReturn() })); },
    onMap: goMap,
  });
  renderDuelBar(playEls.duel, state, {
    displayScore: G.displayScore, displayRivalScore: G.displayRivalScore,
  });
  renderRivalPanel(playEls.rival, state, { justPlacedRival: G.justPlacedRival });
  renderBoard(playEls.board, state, {
    hoverIdx: G.hoverIdx,
    cursorIdx: G.cursorIdx,
    previewCard: currentCard(state),
    justPlaced: G.justPlaced,
    onHover: (idx) => {
      if (!G || G.hoverIdx === idx) return;
      G.hoverIdx = idx;
      if (idx != null) G.cursorIdx = idx;
      renderPlay();
    },
    onClick: (idx, pointerType) => {
      // Touch/pen: first tap previews (ghost + delta), second tap on the
      // same cell places, tap elsewhere moves the preview. Mouse places.
      if ((pointerType === 'touch' || pointerType === 'pen') && G.hoverIdx !== idx) {
        G.hoverIdx = idx;
        G.cursorIdx = idx;
        renderPlay();
        return;
      }
      doPlace(idx);
    },
  });
  renderRightPanel(playEls.right, state, {
    hoverIdx: G.hoverIdx,
    log: G.log,
    canUndo: state.phase === 'playing' && (state.history || []).length > 0,
    onDiscard: doDiscard,
    onUndo: doUndo,
  });
  animateScores();
}

// Display scores count up/down toward the real state scores, visibly.
function animateScores() {
  if (scoreAnim) clearInterval(scoreAnim);
  if (!G) return;
  if (shot) {
    G.displayScore = G.state.score;
    G.displayRivalScore = G.state.rivalScore;
    paintDisplayScores();
    return;
  }
  scoreAnim = setInterval(() => {
    if (!G) { clearInterval(scoreAnim); return; }
    let done = true;
    if (G.displayScore !== G.state.score) {
      done = false;
      const diff = G.state.score - G.displayScore;
      const step = Math.sign(diff) * Math.max(1, Math.ceil(Math.abs(diff) / 6));
      G.displayScore += step;
      if ((diff > 0 && G.displayScore > G.state.score) ||
          (diff < 0 && G.displayScore < G.state.score)) {
        G.displayScore = G.state.score;
      }
    }
    if (G.displayRivalScore !== G.state.rivalScore) {
      done = false;
      const diff = G.state.rivalScore - G.displayRivalScore;
      const step = Math.sign(diff) * Math.max(1, Math.ceil(Math.abs(diff) / 6));
      G.displayRivalScore += step;
      if ((diff > 0 && G.displayRivalScore > G.state.rivalScore) ||
          (diff < 0 && G.displayRivalScore < G.state.rivalScore)) {
        G.displayRivalScore = G.state.rivalScore;
      }
    }
    paintDisplayScores();
    if (done) clearInterval(scoreAnim);
  }, 45);
}
function paintDisplayScores() {
  if (!G || !playEls) return;
  stage.querySelectorAll('[data-score-you]').forEach((n) => { n.textContent = G.displayScore; });
  stage.querySelectorAll('[data-score-rival]').forEach((n) => { n.textContent = G.displayRivalScore; });
}

function rivalPlacedCells(before, after) {
  const placed = [];
  for (let i = 0; i < 25; i++) {
    if (!cellCard(before[i]) && cellCard(after[i])) placed.push(i);
  }
  return placed;
}

function handleEvents(events) {
  let sawLine = false;
  for (const ev of events || []) {
    if (typeof ev === 'string') { pushLog(ev); continue; }
    if (!ev || typeof ev !== 'object') continue;
    if (ev.type === 'line') {
      sawLine = true;
      const msg = `${ev.label || 'Line'} complete +${ev.points || 0}`;
      toast(msg, 'good'); pushLog(msg);
      audio.lineComplete(ev.points || 5);
    } else if (ev.type === 'rival-line') {
      const msg = `Rival: ${ev.label || 'line'} +${ev.points || 0}`;
      toast(msg, 'bad'); pushLog(msg, 'rival');
    } else if (ev.type === 'tier') {
      const msg = ev.message || 'Tier reached!';
      toast(msg, 'good'); pushLog(msg); audio.tier();
    } else if (ev.message || ev.text) {
      pushLog(ev.message || ev.text, ev.type && ev.type.startsWith('rival') ? 'rival' : '');
    }
  }
  return sawLine;
}

function checkTaunt() {
  const deficit = G.state.rivalScore - G.state.score;
  const bucket = deficit >= 25 ? Math.floor(deficit / 25) : 0;
  if (bucket > G.tauntBucket && RIVAL_TAUNTS.length) {
    const line = RIVAL_TAUNTS[(bucket + G.state.moves) % RIVAL_TAUNTS.length];
    toast(`${G.contract.rivalName}: “${line}”`, 'taunt');
    pushLog(`${G.contract.rivalName}: “${line}”`, 'rival');
  }
  G.tauntBucket = bucket;
}

function doPlace(idx) {
  if (!G || G.state.phase !== 'playing') return;
  const { state } = G;
  if (!isPlayable(state.board, idx) || !currentCard(state)) return;
  audio.unlock();
  const beforeScore = state.score;
  const beforeRival = state.rivalScore;
  const rivalBefore = state.rivalBoard.slice();
  const result = place(state, idx);
  if (result && result.ok === false) { toast('That cell cannot take a card.', 'bad'); return; }
  G.justPlaced = idx;
  G.hoverIdx = null;
  const rivalCells = rivalPlacedCells(rivalBefore, state.rivalBoard);
  G.justPlacedRival = rivalCells.length ? rivalCells[rivalCells.length - 1] : null;
  audio.place();
  if (rivalCells.length) setTimeout(() => audio.rivalPlace(), 160);
  const sawLine = handleEvents(result && result.events);
  const delta = state.score - beforeScore;
  if (delta > 0 && !sawLine) {
    pushLog(`Score +${delta} — now ${state.score}.`);
    audio.lineComplete(delta);
  } else if (PLACE_LINES.length && state.phase === 'playing') {
    pushLog(PLACE_LINES[state.moves % PLACE_LINES.length]);
  }
  if (state.rivalScore > beforeRival) {
    pushLog(`Rival score +${state.rivalScore - beforeRival} — now ${state.rivalScore}.`, 'rival');
  }
  checkTaunt();
  renderPlay();
  requestAnimationFrame(() => {
    const cell = playEls.board.querySelector(`[data-cell="${idx}"]`);
    if (delta > 0) { floatScore(cell, `+${delta}`); sparkleBurst(cell); }
    if (G && G.justPlacedRival != null && state.rivalScore > beforeRival) {
      const rCell = stage.querySelector(`#rival-panel [data-cell="${G.justPlacedRival}"]`);
      floatScore(rCell, `+${state.rivalScore - beforeRival}`, 'rival');
    }
  });
  if (state.phase !== 'playing') finishGame();
}

function doDiscard() {
  if (!G || G.state.phase !== 'playing') return;
  const result = discard(G.state);
  if (result && result.ok === false) { toast('No discards left.', 'bad'); return; }
  audio.discard();
  G.justPlaced = null;
  G.hoverIdx = null; // next card needs a fresh preview (touch two-tap)
  pushLog(`Discarded. ${G.state.discardsLeft} discard${G.state.discardsLeft === 1 ? '' : 's'} left.`);
  renderPlay();
}

function doUndo() {
  if (!G || G.state.phase !== 'playing') return;
  const result = undo(G.state);
  if (result === false || (result && result.ok === false)) { toast('Nothing to undo.', 'bad'); return; }
  audio.undo();
  G.justPlaced = null;
  G.justPlacedRival = null;
  G.hoverIdx = null;
  pushLog('Placement undone — the ledger rewrites itself.');
  renderPlay();
}

function toggleMute() {
  audio.setMuted(!audio.isMuted());
  save.settings.muted = audio.isMuted();
  persist();
  if (G && playEls && stage.contains(playEls.topbar)) renderPlay();
}

// ---------- finish, saving, achievements ----------
function boardCodes(board) {
  return board.map((cell) => {
    if (cell === 'blocked') return 'X';
    const card = cellCard(cell);
    return card ? cardCode(card) : null;
  });
}

function checkAchievements(ctx) {
  const earned = new Set(save.achievements || []);
  const fresh = [];
  const totalTally = Object.values(save.ledger.handTally || {}).reduce((s, n) => s + n, 0);
  const cleared = Object.keys(save.stars || {}).filter((k) => save.stars[k] > 0).length;
  const tally = save.ledger.handTally || {};
  // Explicit predicate per achievement id (all 16 in data/achievements.js).
  const predicates = {
    'first-win': () => ctx.won,
    'first-flush': () => (tally.flush || 0) + (tally.straightflush || 0) +
      (tally.royal || 0) > 0,
    'first-royal': () => (tally.royal || 0) > 0,
    'win-by-fifty': () => ctx.won && ctx.margin >= 50,
    'clear-eight': () => cleared >= 8,
    'clear-all': () => cleared >= 16,
    'no-discards-used': () => ctx.won && ctx.discardsUsed === 0,
    'daily-win': () => ctx.won && ctx.mode === 'daily',
    'gold-tier': () => ctx.tier >= 3,
    'compass-tier': () => ctx.tier >= 4,
    'ten-wins': () => (save.wins || 0) >= 10,
    'win-lowball': () => ctx.won && ctx.contract.modifier === 'lowball',
    'win-storm': () => ctx.won && ctx.contract.modifier === 'storm',
    'three-stars': () => ctx.stars >= 3,
    'ledger-hundred-lines': () => totalTally >= 100,
    'win-without-undo': () => ctx.won && ctx.undos === 0,
  };
  for (const a of ACHIEVEMENTS) {
    if (earned.has(a.id)) continue;
    const predicate = predicates[a.id];
    if (predicate && predicate()) {
      earned.add(a.id);
      fresh.push(a);
    }
  }
  save.achievements = [...earned];
  return fresh;
}

function finishGame() {
  if (!G || G.finishHandled) return;
  G.finishHandled = true;
  const { state, contract, mode } = G;
  const won = state.phase === 'won';
  const stars = starsFor(state.score, state.rivalScore, contract);
  const tier = tierFor(state.score, contract);
  let newAchievements = [];

  if (!shot) {
    if (won) save.wins = (save.wins || 0) + 1;
    else save.losses = (save.losses || 0) + 1;
    if (mode === 'campaign') {
      save.stars[contract.id] = Math.max(save.stars[contract.id] || 0, stars);
      save.best[contract.id] = Math.max(save.best[contract.id] || 0, state.score);
      if (won) save.unlocked = Math.max(save.unlocked || 1,
        Math.min(CONTRACTS.length, contract.n + 1));
    } else if (mode === 'daily') {
      save.dailyDone = new Date().toISOString().slice(0, 10);
      save.dailyBest = Math.max(save.dailyBest || 0, state.score);
    } else if (mode === 'free' && won) {
      save.freeWins = (save.freeWins || 0) + 1;
    }
    if (!save.ledger) save.ledger = { handTally: {}, bestBoards: {}, seeds: [] };
    for (const line of LINES) {
      const r = lineResult(state.board, line, contract);
      if (r.complete) save.ledger.handTally[r.category] = (save.ledger.handTally[r.category] || 0) + 1;
    }
    if (mode === 'campaign') {
      const prev = save.ledger.bestBoards[contract.id];
      if (!prev || state.score > prev.score) {
        save.ledger.bestBoards[contract.id] = { score: state.score, board: boardCodes(state.board) };
      }
    }
    save.ledger.seeds = [...(save.ledger.seeds || []),
      { seed: G.seed, contractId: contract.id, score: state.score, result: won ? 'win' : 'loss' }].slice(-30);
    newAchievements = checkAchievements({
      won, contract, mode, stars, tier,
      margin: state.score - state.rivalScore,
      discardsUsed: state.discardsUsed || 0,
      undos: state.undos || 0,
    });
    persist();
  }

  if (won) audio.win(); else audio.lose();
  const hasNext = mode === 'campaign' && contract.n < CONTRACTS.length;
  const result = { won, state, stars, tier, newAchievements, hasNext,
    instant: !!shot }; // shots render final stars/scores, no mid-animation
  const replaySeed = mode === 'campaign' ? contract.seed : G.seed;
  setTimeout(() => {
    show(resultScreen(result, {
      onNext: () => {
        const next = CONTRACTS[contract.n]; // n is 1-based: index n is next
        if (next) startContract(next, seedParam || next.seed, 'campaign');
        else goMap();
      },
      onReplay: () => startContract(contract, replaySeed, mode),
      onMap: goMap,
    }));
    newAchievements.forEach((a) => toast(`Honour earned: ${a.glyph || '✦'} ${a.name}`, 'good'));
  }, shot ? 0 : 1150);
}

// ---------- keyboard ----------
document.addEventListener('keydown', (e) => {
  if (e.key === 'm' || e.key === 'M') { toggleMute(); return; }
  if (!G || !playEls || !stage.contains(playEls.board)) {
    if (e.key === 'Escape') goTitle();
    return;
  }
  const { state } = G;
  const row = Math.floor(G.cursorIdx / 5);
  const col = G.cursorIdx % 5;
  const move = (r, c) => {
    G.cursorIdx = Math.max(0, Math.min(4, r)) * 5 + Math.max(0, Math.min(4, c));
    G.hoverIdx = isPlayable(state.board, G.cursorIdx) ? G.cursorIdx : null;
    renderPlay();
  };
  switch (e.key) {
    case 'ArrowUp': e.preventDefault(); move(row - 1, col); break;
    case 'ArrowDown': e.preventDefault(); move(row + 1, col); break;
    case 'ArrowLeft': e.preventDefault(); move(row, col - 1); break;
    case 'ArrowRight': e.preventDefault(); move(row, col + 1); break;
    case 'Enter': case ' ': e.preventDefault(); doPlace(G.cursorIdx); break;
    case 'd': case 'D': doDiscard(); break;
    case 'u': case 'U': doUndo(); break;
    case 'h': case 'H':
      helpReturn = () => { buildPlayScreen(); renderPlay(); };
      show(helpScreen({ onBack: () => helpReturn && helpReturn() }));
      break;
    case 'Escape': goMap(); break;
    default: break;
  }
});

// First gesture unlocks audio + starts the harbour arpeggio (never in shots).
if (!shot) {
  const kick = () => { audio.unlock(); audio.startBgm(); };
  document.addEventListener('pointerdown', kick, { once: true });
  document.addEventListener('keydown', kick, { once: true });
}

// ---------- shot scenes (real state, in-memory save, never persisted) ----------
function greedyPlace(state, worst = false) {
  const card = currentCard(state);
  if (!card || state.phase !== 'playing') return false;
  const ranked = bestPlacements(state.board, card, state.contract);
  if (!ranked.length) return false;
  place(state, worst ? ranked[ranked.length - 1].idx : ranked[0].idx);
  return true;
}
function playOut(contract, seed, worst = false) {
  const state = createGame(contract, seed);
  let guard = 0;
  while (state.phase === 'playing' && guard++ < 60) {
    if (!greedyPlace(state, worst)) break;
  }
  return state;
}
function prefillSave() {
  save.unlocked = 9;
  save.wins = 11;
  save.losses = 4;
  save.freeWins = 3;
  save.dailyBest = 121;
  const starPlan = [3, 3, 2, 3, 2, 1, 2, 0];
  const bestPlan = [148, 132, 121, 156, 118, 104, 127, 0];
  CONTRACTS.slice(0, 8).forEach((c, i) => {
    if (starPlan[i] > 0) { save.stars[c.id] = starPlan[i]; save.best[c.id] = bestPlan[i]; }
  });
  save.ledger.handTally = {
    royal: 1, straightflush: 2, quads: 5, fullhouse: 14, flush: 23,
    straight: 19, trips: 31, twopair: 38, pair: 64, high: 27,
  };
  // Plausible honours for this prefill (7 contracts cleared, 11 wins, 224
  // lines tallied incl. a royal, 3-star bests): exactly these 8 are lit,
  // matching the Honours 8/16 header. No clear-eight/clear-all impossibles.
  save.achievements = ['first-win', 'first-flush', 'first-royal',
    'no-discards-used', 'gold-tier', 'three-stars', 'ten-wins',
    'ledger-hundred-lines'];
  const demoState = playOut(CONTRACTS[3], 'shot-ledger-board');
  save.ledger.bestBoards[CONTRACTS[3].id] = {
    score: Math.max(demoState.score, save.best[CONTRACTS[3].id] || 0),
    board: boardCodes(demoState.board),
  };
  const demoState2 = playOut(CONTRACTS[0], 'shot-ledger-board-2');
  save.ledger.bestBoards[CONTRACTS[0].id] = {
    score: Math.max(demoState2.score, save.best[CONTRACTS[0].id] || 0),
    board: boardCodes(demoState2.board),
  };
  save.ledger.seeds = [
    { seed: 'harbour-7', contractId: CONTRACTS[6].id, score: 127, result: 'win' },
    { seed: 'harbour-6', contractId: CONTRACTS[5].id, score: 104, result: 'win' },
    { seed: 'harbour-5', contractId: CONTRACTS[4].id, score: 88, result: 'loss' },
  ];
}

function shotScene(name) {
  prefillSave();
  if (name === 'title') { goTitle(); return; }
  if (name === 'map') { goMap(); return; }
  if (name === 'ledger') { show(ledgerScreen(save, { onBack: goTitle })); return; }
  if (name === 'play') {
    const contract = CONTRACTS[7]; // contract 8, storm
    // Deterministic seed search: real greedy play, but pick a seed where the
    // cover shows a live, close duel and the previewed move reads as a good
    // one (positive gain), not a forced poor placement.
    let chosenSeed = seedParam || 'shot-play-0';
    if (!seedParam) {
      let best = null;
      for (let i = 0; i < 200; i++) {
        const probe = createGame(contract, `shot-play-${i}`);
        for (let k = 0; k < 19; k++) greedyPlace(probe);
        if (probe.phase !== 'playing') continue;
        const deficit = probe.rivalScore - probe.score;
        const probeCard = currentCard(probe);
        const ranked = probeCard ? bestPlacements(probe.board, probeCard, contract) : [];
        const gain = ranked.length ? ranked[0].gain : -99;
        const good = probe.score >= 30 && deficit <= 15 && gain >= 4;
        const rank = (good ? 1000 : 0) + probe.score - Math.max(0, deficit) + gain * 4;
        if (!best || rank > best.rank) best = { seed: `shot-play-${i}`, rank };
        if (good) { chosenSeed = `shot-play-${i}`; break; }
      }
      if (best && chosenSeed === 'shot-play-0') chosenSeed = best.seed;
    }
    startContract(contract, chosenSeed, 'campaign');
    for (let i = 0; i < 19; i++) greedyPlace(G.state);
    const card = currentCard(G.state);
    const ranked = card ? bestPlacements(G.state.board, card, contract) : [];
    G.hoverIdx = ranked.length ? ranked[0].idx : null;
    G.cursorIdx = G.hoverIdx != null ? G.hoverIdx : 12;
    G.justPlaced = null;
    G.log = [
      { text: `Storm over ${contract.harbour} — diagonals score full.`, kind: '' },
      { text: `Rival score ${G.state.rivalScore}; your ledger ${G.state.score}.`, kind: 'rival' },
      { text: 'Preview shows every line this card would change.', kind: '' },
    ];
    renderPlay();
    return;
  }
  if (name === 'win' || name === 'loss') {
    let state = null;
    if (name === 'win') {
      // Credible win, not a blowout: margin 12-40, stars >= 2, score >= 80.
      // Rank candidates toward a ~24-point margin with a strong score.
      let best = null;
      let fallback = null;
      const tries = seedParam ? 1 : 160;
      for (let i = 0; i < tries; i++) {
        const s = playOut(CONTRACTS[2], seedParam || `shot-win-${i}`);
        if (s.phase !== 'won') continue;
        const margin = s.score - s.rivalScore;
        const stars = starsFor(s.score, s.rivalScore, s.contract);
        if (!fallback || margin < fallback.score - fallback.rivalScore) fallback = s;
        if (margin < 12 || margin > 40 || stars < 2 || s.score < 80) continue;
        const rank = 200 - Math.abs(margin - 24) * 2 + Math.min(s.score, 130) / 5
          + (stars >= 3 ? 12 : 0);
        if (!best || rank > best.rank) best = { s, rank };
      }
      state = (best && best.s) || fallback || playOut(CONTRACTS[0], 'shot-win-fallback');
    } else {
      // Greedy play against the finale rival loses often, with realistic
      // scores; pick a loss margin of 8-30, ranked toward ~18.
      let best = null;
      let fallback = null;
      const tries = seedParam ? 1 : 160;
      for (let i = 0; i < tries; i++) {
        const s = playOut(CONTRACTS[15], seedParam || `shot-loss-${i}`);
        if (s.phase !== 'lost') continue;
        const margin = s.rivalScore - s.score;
        if (!fallback || margin < fallback.rivalScore - fallback.score) fallback = s;
        if (margin < 8 || margin > 30) continue;
        const rank = 200 - Math.abs(margin - 18) * 2 + Math.min(s.score, 110) / 5;
        if (!best || rank > best.rank) best = { s, rank };
      }
      state = (best && best.s) || fallback || playOut(CONTRACTS[15], 'shot-loss-fallback', true);
    }
    G = { state, contract: state.contract, seed: 'shot', mode: 'campaign',
      hoverIdx: null, cursorIdx: 12, log: [], displayScore: state.score,
      displayRivalScore: state.rivalScore, justPlaced: null, justPlacedRival: null,
      tauntBucket: 0, finishHandled: false };
    finishGame();
    return;
  }
  goTitle();
}

function selftestScreen() {
  const results = runSelfTests();
  const passed = results.filter((r) => r.ok).length;
  const el = document.createElement('div');
  el.className = 'screen overlay-screen';
  el.innerHTML = `<div class="screen-head"><h2>SELFTEST</h2>
    <span class="muted">${passed}/${results.length} passed</span></div>
    <div class="screen-scroll"><div class="selftest-list">${
    results.map((r) => `<div class="${r.ok ? 'ok' : 'fail'}">${r.ok ? '✓' : '✗'} ${esc(r.name)}${
      r.detail ? ` <span class="muted">— ${esc(r.detail)}</span>` : ''}</div>`).join('')
    }</div></div>`;
  show(el);
  document.title = 'shot-ready';
}

// ---------- boot ----------
initEffects(stage);
if (params.get('selftest')) selftestScreen();
else if (shot) shotScene(shot);
else goTitle();
