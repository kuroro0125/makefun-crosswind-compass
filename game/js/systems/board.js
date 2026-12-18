// board.js — the 5x5 compass board, its 12 scoring lines, and modifier setup.
import { buildDeck } from './deck.js';

function makeLine(id, kind, cells, label) {
  return { id, kind, cells, label };
}

// The 12 lines: 5 rows, 5 columns, 2 crosswind diagonals.
export const LINES = [
  ...[0, 1, 2, 3, 4].map((r) =>
    makeLine('r' + r, 'row', [0, 1, 2, 3, 4].map((c) => r * 5 + c), 'Row ' + (r + 1))),
  ...[0, 1, 2, 3, 4].map((c) =>
    makeLine('c' + c, 'col', [0, 1, 2, 3, 4].map((r) => r * 5 + c), 'Column ' + (c + 1))),
  makeLine('d0', 'diag', [0, 6, 12, 18, 24], 'Crosswind ↘'),
  makeLine('d1', 'diag', [4, 8, 12, 16, 20], 'Crosswind ↙'),
];

export const LINE_BY_ID = Object.fromEntries(LINES.map((l) => [l.id, l]));

// LINES_BY_CELL[i] = ids of the lines passing through cell i.
export const LINES_BY_CELL = Array.from({ length: 25 }, (_, i) =>
  LINES.filter((l) => l.cells.includes(i)).map((l) => l.id));

// The card sitting in a cell, or null (empty / blocked).
export function cellCard(cell) {
  if (!cell || cell === 'blocked') return null;
  if (cell.fixed && cell.card) return cell.card;
  if (typeof cell.rank === 'number' && cell.suit) return cell;
  return null;
}

export function isPlayable(board, i) {
  return i >= 0 && i < 25 && board[i] === null;
}

export function placedCount(board) {
  return board.reduce((n, cell) => n + (cellCard(cell) ? 1 : 0), 0);
}

export function blockedCount(board) {
  return board.reduce((n, cell) => n + (cell === 'blocked' ? 1 : 0), 0);
}

// True when every playable cell holds a card.
export function boardFull(board) {
  return board.every((cell) => cell !== null);
}

// A fresh board with the contract modifier's setup applied.
// rng is a dedicated setup stream, so the shoe order is never disturbed.
export function emptyBoard(contract, rng) {
  const board = Array(25).fill(null);
  if (!contract || !rng) return board;

  if (contract.modifier === 'reef') {
    // Two blocked reef cells, rotationally symmetric, never the centre.
    const candidates = [];
    for (let i = 0; i < 25; i++) if (i !== 12) candidates.push(i);
    const first = rng.pick(candidates);
    board[first] = 'blocked';
    board[24 - first] = 'blocked';
  } else if (contract.modifier === 'anchors') {
    // Three pre-placed fixed anchor cards on distinct cells.
    const cells = rng.shuffle(Array.from({ length: 25 }, (_, i) => i)).slice(0, 3);
    const cards = rng.shuffle(buildDeck(contract)).slice(0, 3);
    cells.forEach((idx, k) => {
      board[idx] = { card: cards[k], fixed: true };
    });
  }
  // centrewild / storm / suitwind / rankcap / nodiscard / lowball / none: plain.
  return board;
}

// Cards already fixed on the board (anchors), so shoes can exclude them.
export function fixedCards(board) {
  const out = [];
  for (const cell of board) {
    if (cell && cell !== 'blocked' && cell.fixed && cell.card) out.push(cell.card);
  }
  return out;
}
