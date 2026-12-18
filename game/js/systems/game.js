// game.js — one duel's state machine: player placements, rival replies, undo, finish.
import { makeRng } from './rng.js';
import { shoeFor } from './deck.js';
import { emptyBoard, boardFull, isPlayable, LINE_BY_ID, LINES_BY_CELL } from './board.js';
import { boardScore, lineResult, tierFor } from './scoring.js';
import { rivalMove, shoeWithoutFixed } from './rival.js';

export function createGame(contract, seed) {
  const gameSeed = seed !== undefined && seed !== null ? String(seed) : contract.seed;
  const board = emptyBoard(contract, makeRng(gameSeed + '-board'));
  const rivalBoard = emptyBoard(contract, makeRng(gameSeed + '-rival-board'));
  const state = {
    contract,
    seed: gameSeed,
    board,
    rivalBoard,
    shoe: shoeWithoutFixed(shoeFor(gameSeed, contract), board),
    shoeIdx: 0,
    rivalShoe: shoeWithoutFixed(shoeFor(gameSeed + '-rival', contract), rivalBoard),
    rivalIdx: 0,
    discardsLeft: contract.discards,
    rivalDiscardsLeft: contract.discards,
    history: [],
    rivalHistory: [],
    score: 0,
    rivalScore: 0,
    phase: 'playing',
    moves: 0,
    undos: 0,
    discardsUsed: 0,
    rivalRng: makeRng(gameSeed + '-rival-ai'),
  };
  refreshScores(state);
  return state;
}

export function currentCard(state) {
  return state.shoe[state.shoeIdx] || null;
}

export function nextCard(state) {
  return state.shoe[state.shoeIdx + 1] || null;
}

// The rival's next three cards, face-up.
export function rivalHand(state) {
  return state.rivalShoe.slice(state.rivalIdx, state.rivalIdx + 3);
}

export function refreshScores(state) {
  state.score = boardScore(state.board, state.contract).total;
  state.rivalScore = boardScore(state.rivalBoard, state.contract).total;
  return state;
}

function snapshot(state) {
  return {
    board: state.board.slice(),
    rivalBoard: state.rivalBoard.slice(),
    shoeIdx: state.shoeIdx,
    rivalIdx: state.rivalIdx,
    discardsLeft: state.discardsLeft,
    rivalDiscardsLeft: state.rivalDiscardsLeft,
    rivalHistoryLength: state.rivalHistory.length,
    score: state.score,
    rivalScore: state.rivalScore,
    moves: state.moves,
    discardsUsed: state.discardsUsed,
    phase: state.phase,
    rivalRngState: state.rivalRng.getState(),
  };
}

// Events for lines through idx that just completed with points.
function completionEvents(board, idx, contract, type) {
  const events = [];
  for (const lineId of LINES_BY_CELL[idx]) {
    const line = LINE_BY_ID[lineId];
    const result = lineResult(board, line, contract);
    if (result.complete && result.points > 0) {
      events.push({
        type,
        lineId,
        label: line.label + ': ' + result.label,
        category: result.category,
        points: result.points,
      });
    }
  }
  return events;
}

// The rival acts until it places one card (discards don't end its turn),
// capped at 4 actions so a discard streak can never stall the duel.
function rivalTurn(state, events) {
  let actions = 0;
  while (
    actions < 4 &&
    !boardFull(state.rivalBoard) &&
    state.rivalIdx < state.rivalShoe.length
  ) {
    actions++;
    const move = rivalMove({
      board: state.rivalBoard,
      shoe: state.rivalShoe,
      shoeIdx: state.rivalIdx,
      discardsLeft: state.rivalDiscardsLeft,
      contract: state.contract,
      rng: state.rivalRng,
    });
    if (move.action === 'discard' && state.rivalDiscardsLeft > 0) {
      state.rivalDiscardsLeft--;
      state.rivalHistory.push({ action: 'discard', card: state.rivalShoe[state.rivalIdx] });
      events.push({ type: 'rival-discard', card: state.rivalShoe[state.rivalIdx] });
      state.rivalIdx++;
      continue;
    }
    if (move.action !== 'place') break;
    const card = state.rivalShoe[state.rivalIdx];
    state.rivalBoard[move.idx] = card;
    state.rivalIdx++;
    state.rivalHistory.push({ action: 'place', idx: move.idx, card });
    events.push({ type: 'rival-place', idx: move.idx, card });
    events.push(...completionEvents(state.rivalBoard, move.idx, state.contract, 'rival-line'));
    break;
  }
}

// Rival plays out every remaining placement, then the duel is decided.
function finishGame(state, events) {
  let guard = 0;
  while (
    !boardFull(state.rivalBoard) &&
    state.rivalIdx < state.rivalShoe.length &&
    guard++ < 200
  ) {
    rivalTurn(state, events);
  }
  refreshScores(state);
  state.phase = state.score > state.rivalScore ? 'won' : 'lost';
  events.push({
    type: 'finish',
    phase: state.phase,
    score: state.score,
    rivalScore: state.rivalScore,
  });
}

export function place(state, idx) {
  const card = currentCard(state);
  if (state.phase !== 'playing' || !card || !isPlayable(state.board, idx)) {
    return { ok: false, events: [] };
  }
  const tierBefore = tierFor(state.score, state.contract);
  state.history.push(snapshot(state));

  state.board[idx] = card;
  state.shoeIdx++;
  state.moves++;
  const events = [{ type: 'place', idx, card }];
  events.push(...completionEvents(state.board, idx, state.contract, 'line'));

  rivalTurn(state, events);
  refreshScores(state);

  const tierAfter = tierFor(state.score, state.contract);
  if (tierAfter > tierBefore) {
    events.push({ type: 'tier', tier: tierAfter, score: state.score });
  }

  if (boardFull(state.board) || state.shoeIdx >= state.shoe.length) {
    finishGame(state, events);
  }
  return { ok: true, events };
}

// Player discards the current card; the rival does not move.
export function discard(state) {
  const card = currentCard(state);
  if (state.phase !== 'playing' || !card || state.discardsLeft <= 0) {
    return { ok: false, events: [] };
  }
  state.history.push(snapshot(state));
  state.discardsLeft--;
  state.discardsUsed++;
  state.shoeIdx++;
  const events = [{ type: 'discard', card }];
  if (state.shoeIdx >= state.shoe.length && !boardFull(state.board)) {
    finishGame(state, events);
  }
  return { ok: true, events };
}

// Revert the last player action and every rival action it triggered.
export function undo(state) {
  const snap = state.history.pop();
  if (!snap) return { ok: false, events: [] };
  state.board = snap.board;
  state.rivalBoard = snap.rivalBoard;
  state.shoeIdx = snap.shoeIdx;
  state.rivalIdx = snap.rivalIdx;
  state.discardsLeft = snap.discardsLeft;
  state.rivalDiscardsLeft = snap.rivalDiscardsLeft;
  state.rivalHistory.length = snap.rivalHistoryLength;
  state.moves = snap.moves;
  state.discardsUsed = snap.discardsUsed;
  state.phase = 'playing';
  state.rivalRng.setState(snap.rivalRngState);
  state.undos++;
  refreshScores(state);
  return { ok: true, events: [{ type: 'undo' }] };
}
