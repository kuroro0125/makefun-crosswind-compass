// selftest.js — pure-logic verification suite for every system and data count.
import { makeRng, hashSeed } from './rng.js';
import { buildShoe, shoeFor } from './deck.js';
import { LINES, LINES_BY_CELL, emptyBoard, boardFull, placedCount, cellCard } from './board.js';
import { evaluateCards } from './hands.js';
import { lineResult, boardScore, tierFor, starsFor } from './scoring.js';
import { linePotential, placementGain, bestPlacements } from './potential.js';
import { simulateRival } from './rival.js';
import { createGame, place, discard, undo, currentCard, rivalHand } from './game.js';
import { defaultSave, loadSave, storeSave, SAVE_KEY } from './save.js';
import { dailySeed, dailyContract, freeContract } from './daily.js';
import { CONTRACTS } from '../data/contracts.js';
import { MODIFIERS } from '../data/modifiers.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { CHAPTERS } from '../data/harbours.js';

function card(code) {
  const suit = code.slice(-1);
  const r = code.slice(0, -1);
  const rank = { J: 11, Q: 12, K: 13, A: 14 }[r] || Number(r);
  return { rank, suit };
}
function cards(...codes) {
  return codes.map(card);
}
function contract(modifier, extra = {}) {
  return {
    id: 'test-' + modifier, n: 1, harbour: 'Test', title: 'Test', chapter: 1,
    modifier, windSuit: null, discards: modifier === 'nodiscard' ? 0 : 3,
    rivalSkill: 0.5, rivalName: 'Tester', tiers: [60, 90, 125, 160],
    seed: 'test', brief: '', ...extra,
  };
}
function boardWith(entries) {
  const board = Array(25).fill(null);
  for (const [idx, code] of entries) board[idx] = card(code);
  return board;
}
function greedyScore(c, seed) {
  const board = emptyBoard(c, makeRng(seed + '-board'));
  const shoe = shoeFor(seed, c);
  let idx = 0;
  let discards = c.discards;
  while (!boardFull(board) && idx < shoe.length) {
    const placements = bestPlacements(board, shoe[idx], c);
    if (placements[0].gain < 1.5 && discards > 0 && shoe.length - idx > placements.length) {
      discards--;
      idx++;
      continue;
    }
    board[placements[0].idx] = shoe[idx];
    idx++;
  }
  return boardScore(board, c).total;
}
function randomScore(c, seed) {
  const board = emptyBoard(c, makeRng(seed + '-board'));
  const shoe = shoeFor(seed, c);
  const rng = makeRng(seed + '-random');
  let idx = 0;
  while (!boardFull(board) && idx < shoe.length) {
    const cells = [];
    for (let i = 0; i < 25; i++) if (board[i] === null) cells.push(i);
    board[rng.pick(cells)] = shoe[idx];
    idx++;
  }
  return boardScore(board, c).total;
}

export function runSelfTests() {
  const tests = [];
  const test = (name, fn) => {
    try {
      const detail = fn();
      tests.push({ name, ok: detail !== false, detail: String(detail ?? 'ok') });
    } catch (e) {
      tests.push({ name, ok: false, detail: 'threw: ' + e.message });
    }
  };
  const eq = (a, b, what) => {
    if (a !== b) throw new Error(what + ': expected ' + b + ', got ' + a);
    return what + ' = ' + a;
  };

  // --- Hand categories (5-card table) ---
  test('royal flush scores 100', () => {
    const r = evaluateCards(cards('10S', 'JS', 'QS', 'KS', 'AS'));
    return eq(r.category, 'royal', 'category') + ', ' + eq(r.points, 100, 'points');
  });
  test('straight flush scores 75', () =>
    eq(evaluateCards(cards('5H', '6H', '7H', '8H', '9H')).points, 75, 'points'));
  test('quads score 50', () =>
    eq(evaluateCards(cards('9S', '9H', '9D', '9C', '2S')).points, 50, 'points'));
  test('full house scores 25', () =>
    eq(evaluateCards(cards('9S', '9H', '9D', '2C', '2S')).points, 25, 'points'));
  test('flush scores 20', () =>
    eq(evaluateCards(cards('2D', '5D', '8D', 'JD', 'KD')).points, 20, 'points'));
  test('straight scores 15', () =>
    eq(evaluateCards(cards('5S', '6H', '7D', '8C', '9S')).points, 15, 'points'));
  test('ace-low straight counts', () => {
    const r = evaluateCards(cards('AS', '2H', '3D', '4C', '5S'));
    return eq(r.category, 'straight', 'category') + ', ' + eq(r.points, 15, 'points');
  });
  test('trips score 10', () =>
    eq(evaluateCards(cards('7S', '7H', '7D', '2C', 'KS')).points, 10, 'points'));
  test('two pair scores 5', () =>
    eq(evaluateCards(cards('7S', '7H', '2D', '2C', 'KS')).points, 5, 'points'));
  test('pair scores 2', () =>
    eq(evaluateCards(cards('7S', '7H', '3D', '2C', 'KS')).points, 2, 'points'));
  test('high card scores 0', () =>
    eq(evaluateCards(cards('7S', '9H', '3D', '2C', 'KS')).points, 0, 'points'));
  test('incomplete line names its draw', () => {
    const pair = evaluateCards([...cards('7S', '7H'), null, null, null]);
    const flush = evaluateCards([...cards('2D', '5D', '9D'), null, null]);
    const open = evaluateCards([...cards('5S', '6H', '7D'), null, null]);
    if (pair.category !== 'incomplete' || pair.points !== 0) throw new Error('pair draw shape');
    return [pair.label, flush.label, open.label].join(' / ');
  });

  // --- 4-card (reef) and lowball tables ---
  test('4-card flush scores 15, straight 10', () => {
    eq(evaluateCards(cards('2D', '5D', '8D', 'KD')).points, 15, 'flush');
    return eq(evaluateCards(cards('5S', '6H', '7D', '8C')).points, 10, 'straight');
  });
  test('4-card straight flush 40, quads 50', () => {
    eq(evaluateCards(cards('5H', '6H', '7H', '8H')).points, 40, 'straight flush');
    return eq(evaluateCards(cards('9S', '9H', '9D', '9C')).points, 50, 'quads');
  });
  test('lowball table inverts points', () => {
    const o = { lowball: true };
    eq(evaluateCards(cards('7S', '9H', '3D', '2C', 'KS'), o).points, 10, 'high');
    eq(evaluateCards(cards('7S', '7H', '3D', '2C', 'KS'), o).points, 6, 'pair');
    eq(evaluateCards(cards('7S', '7H', '2D', '2C', 'KS'), o).points, 3, 'two pair');
    eq(evaluateCards(cards('7S', '7H', '7D', '2C', 'KS'), o).points, 1, 'trips');
    return eq(evaluateCards(cards('2D', '5D', '8D', 'JD', 'KD'), o).points, 0, 'flush');
  });

  // --- Modifier scoring ---
  test('diagonal pair halves to 1', () => {
    const board = boardWith([[0, '7S'], [6, '7H'], [12, '3D'], [18, '2C'], [24, 'KS']]);
    const diag = LINES.find((l) => l.id === 'd0');
    return eq(lineResult(board, diag, contract('none')).points, 1, 'points');
  });
  test('storm diagonal scores full', () => {
    const board = boardWith([[0, '7S'], [6, '7H'], [12, '3D'], [18, '2C'], [24, 'KS']]);
    const diag = LINES.find((l) => l.id === 'd0');
    return eq(lineResult(board, diag, contract('storm')).points, 2, 'points');
  });
  test('suitwind row with 3 wind cards doubles', () => {
    const board = boardWith([[0, '9S'], [1, '9H'], [2, '5S'], [3, '3S'], [4, '2D']]);
    const row = LINES.find((l) => l.id === 'r0');
    const c = contract('suitwind', { windSuit: 'S' });
    return eq(lineResult(board, row, c).points, 4, 'points');
  });
  test('centrewild centre completes a royal', () => {
    const board = boardWith([[10, '10S'], [11, 'JS'], [12, '2C'], [13, 'QS'], [14, 'KS']]);
    const row = LINES.find((l) => l.id === 'r2');
    const wild = lineResult(board, row, contract('centrewild'));
    const plain = lineResult(board, row, contract('none'));
    if (wild.points <= plain.points) throw new Error('wild did not improve the line');
    return 'wild ' + wild.points + ' vs plain ' + plain.points;
  });

  // --- Shoe and board setup ---
  test('shoe sizes: 52 normal, 36 rankcap', () => {
    eq(buildShoe(makeRng('a'), contract('none')).length, 52, 'normal');
    const capped = buildShoe(makeRng('a'), contract('rankcap'));
    eq(capped.length, 36, 'rankcap');
    if (capped.some((c) => c.rank > 10)) throw new Error('rankcap leaked a face card');
    return '52 / 36, ranks capped';
  });
  test('shoe is deterministic and duplicate-free', () => {
    const a = shoeFor('selftest-1', contract('none'));
    const b = shoeFor('selftest-1', contract('none'));
    eq(JSON.stringify(a), JSON.stringify(b), 'same seed same shoe');
    const codes = new Set(a.map((c) => c.rank + c.suit));
    return eq(codes.size, 52, 'unique cards');
  });
  test('rng is deterministic', () => {
    eq(hashSeed('compass'), hashSeed('compass'), 'hash');
    const r1 = makeRng('x');
    const r2 = makeRng('x');
    return eq(r1.next(), r2.next(), 'first draw');
  });
  test('12 lines, centre in 4 of them', () => {
    eq(LINES.length, 12, 'lines');
    return eq(LINES_BY_CELL[12].length, 4, 'centre lines');
  });
  test('reef board blocks exactly 2 non-centre cells', () => {
    const board = emptyBoard(contract('reef'), makeRng('reef-1'));
    const blocked = board.filter((c) => c === 'blocked').length;
    eq(blocked, 2, 'blocked');
    if (board[12] === 'blocked') throw new Error('centre blocked');
    return '2 blocked, 23 playable';
  });
  test('anchors board fixes exactly 3 cards', () => {
    const board = emptyBoard(contract('anchors'), makeRng('anchor-1'));
    eq(board.filter((c) => c && c.fixed).length, 3, 'fixed');
    eq(placedCount(board), 3, 'placed');
    if (!board.every((c) => c === null || (c.fixed && cellCard(c)))) {
      throw new Error('anchor cell shape wrong');
    }
    return '3 fixed, 22 playable';
  });
  test('plain modifiers start empty', () => {
    for (const mod of ['none', 'storm', 'centrewild', 'lowball']) {
      const board = emptyBoard(contract(mod), makeRng('p'));
      if (placedCount(board) !== 0) throw new Error(mod + ' not empty');
    }
    return 'empty boards';
  });

  // --- Potential / greedy strength ---
  test('pair potential beats unrelated cards', () => {
    const pair = linePotential(cards('9S', '9H'), contract('none'));
    const junk = linePotential(cards('9S', '3H'), contract('none'));
    if (!(pair > junk)) throw new Error(pair + ' !> ' + junk);
    return 'pair ' + pair.toFixed(1) + ' > junk ' + junk.toFixed(1);
  });
  test('bestPlacements ranks every playable cell, sorted', () => {
    const board = Array(25).fill(null);
    const placements = bestPlacements(board, card('QS'), contract('none'));
    eq(placements.length, 25, 'cells');
    for (let i = 1; i < placements.length; i++) {
      if (placements[i].gain > placements[i - 1].gain) throw new Error('not sorted');
    }
    eq(placements[0].idx, 12, 'centre first');
    return 'centre gain ' + placements[0].gain.toFixed(1);
  });
  test('placementGain is -Infinity on an occupied cell', () => {
    const board = boardWith([[12, 'QS']]);
    return eq(placementGain(board, 12, card('KS'), contract('none')), -Infinity, 'gain');
  });
  test('greedy game on selftest-1 scores at least 55', () => {
    const score = greedyScore(contract('none'), 'selftest-1');
    if (score < 55) throw new Error('greedy only ' + score);
    return 'greedy ' + score;
  });
  test('greedy beats random placement on the same seed', () => {
    const greedy = greedyScore(contract('none'), 'selftest-1');
    const random = randomScore(contract('none'), 'selftest-1');
    if (!(greedy > random + 20)) throw new Error(greedy + ' vs random ' + random);
    return 'greedy ' + greedy + ' vs random ' + random;
  });

  // --- Rival and full game ---
  test('simulateRival completes with a sane score', () => {
    const { board, score } = simulateRival(contract('none'), 'selftest-1');
    if (!boardFull(board)) throw new Error('rival board not full');
    if (score < 10 || score > 300) throw new Error('score out of range: ' + score);
    return 'rival score ' + score;
  });
  test('full greedy playthrough finishes, both boards full', () => {
    const state = createGame(contract('none'), 'selftest-1');
    let guard = 0;
    while (state.phase === 'playing' && guard++ < 100) {
      const placements = bestPlacements(state.board, currentCard(state), state.contract);
      if (placements[0].gain < 1.5 && state.discardsLeft > 0) discard(state);
      else place(state, placements[0].idx);
    }
    if (state.phase !== 'won' && state.phase !== 'lost') throw new Error('phase ' + state.phase);
    if (!boardFull(state.board) || !boardFull(state.rivalBoard)) {
      throw new Error('boards not full at finish');
    }
    return state.phase + ' ' + state.score + '-' + state.rivalScore;
  });
  test('rival hand shows the next 3 cards', () =>
    eq(rivalHand(createGame(contract('none'), 'h')).length, 3, 'cards'));
  test('undo restores board, shoe and rival', () => {
    const state = createGame(contract('none'), 'undo-1');
    const first = currentCard(state);
    place(state, 12);
    if (placedCount(state.board) !== 1) throw new Error('placement missing');
    const result = undo(state);
    if (!result.ok) throw new Error('undo failed');
    eq(placedCount(state.board), 0, 'player cards');
    eq(placedCount(state.rivalBoard), 0, 'rival cards');
    eq(state.shoeIdx, 0, 'shoe index');
    eq(state.rivalIdx, 0, 'rival index');
    if (currentCard(state) !== first) throw new Error('current card changed');
    return 'restored, undos=' + state.undos;
  });
  test('discard limits are enforced', () => {
    const none = createGame(contract('nodiscard'), 'd-1');
    if (discard(none).ok) throw new Error('nodiscard allowed a discard');
    const state = createGame(contract('none'), 'd-2');
    eq(state.discardsLeft, 3, 'discards');
    discard(state);
    discard(state);
    discard(state);
    if (discard(state).ok) throw new Error('fourth discard allowed');
    eq(state.discardsUsed, 3, 'used');
    eq(placedCount(state.rivalBoard), 0, 'rival must not move on discard');
    return '3 discards max, rival still';
  });
  test('illegal placement is refused', () => {
    const state = createGame(contract('none'), 'illegal-1');
    place(state, 12);
    if (place(state, 12).ok) throw new Error('occupied cell accepted');
    return 'refused';
  });

  // --- Tiers, stars, save, daily ---
  test('tierFor counts reached tiers', () => {
    const c = contract('none');
    eq(tierFor(0, c), 0, 'below bronze');
    eq(tierFor(60, c), 1, 'bronze');
    eq(tierFor(130, c), 3, 'gold');
    return eq(tierFor(999, c), 4, 'compass');
  });
  test('starsFor bounds: loss 0, plain win 1, silver 2, gold 3', () => {
    const c = contract('none');
    eq(starsFor(50, 60, c), 0, 'loss');
    eq(starsFor(70, 60, c), 1, 'win');
    eq(starsFor(95, 60, c), 2, 'silver');
    eq(starsFor(130, 60, c), 3, 'gold');
    return eq(starsFor(105, 60, c), 3, 'win by 45');
  });
  test('save default shape and round-trip', () => {
    const save = defaultSave();
    eq(save.unlocked, 1, 'unlocked');
    eq(save.settings.muted, false, 'muted');
    if (!save.ledger || !Array.isArray(save.ledger.seeds)) throw new Error('ledger shape');
    save.wins = 7;
    storeSave(save);
    eq(loadSave().wins, 7, 'round-trip wins');
    if (!SAVE_KEY.includes('crosswind')) throw new Error('save key');
    return 'shape ok, key ' + SAVE_KEY;
  });
  test('daily and free contracts are contract-shaped', () => {
    const date = new Date(2026, 11, 18);
    const daily = dailyContract(date);
    eq(daily.seed, dailySeed(date), 'daily seed');
    eq(daily.tiers.length, 4, 'daily tiers');
    const free = freeContract('free-1');
    eq(free.tiers.length, 4, 'free tiers');
    if (free.rivalSkill < 0 || free.rivalSkill > 1) throw new Error('free skill range');
    return 'daily ' + daily.modifier + ', free ' + free.modifier;
  });

  // --- Data counts ---
  test('data: 16 contracts numbered 1..16', () => {
    eq(CONTRACTS.length, 16, 'contracts');
    const ns = CONTRACTS.map((c) => c.n).sort((a, b) => a - b);
    eq(JSON.stringify(ns), JSON.stringify([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]), 'numbers');
    return '16 contracts';
  });
  test('data: 8 modifiers plus none', () => {
    const ids = (Array.isArray(MODIFIERS) ? MODIFIERS : Object.values(MODIFIERS))
      .map((m) => m.id);
    eq(ids.length, 9, 'modifier defs');
    for (const id of ['none', 'reef', 'anchors', 'suitwind', 'rankcap',
      'nodiscard', 'centrewild', 'storm', 'lowball']) {
      if (!ids.includes(id)) throw new Error('missing modifier ' + id);
    }
    return ids.join(',');
  });
  test('data: 16 achievements', () =>
    eq(ACHIEVEMENTS.length, 16, 'achievements'));
  test('data: chapters cover contracts 1..16', () => {
    eq(CHAPTERS.length, 4, 'chapters');
    const covered = CHAPTERS.flatMap((ch) => ch.contractNs).sort((a, b) => a - b);
    return eq(JSON.stringify(covered),
      JSON.stringify([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]), 'coverage');
  });
  test('data: every contract is playable-shaped', () => {
    for (const c of CONTRACTS) {
      if (!c.id || !c.seed || !Array.isArray(c.tiers) || c.tiers.length !== 4) {
        throw new Error('contract shape: ' + c.id);
      }
      if (c.rivalSkill < 0 || c.rivalSkill > 1) throw new Error('skill: ' + c.id);
      if (c.modifier === 'suitwind' && !c.windSuit) throw new Error('windSuit: ' + c.id);
    }
    return 'all 16 shaped';
  });

  return tests;
}
