// Renders the player's 5x5 board with live line chips, plus the rival mini-board.
import { LINES, cellCard, isPlayable } from '../systems/board.js';
import { lineResult } from '../systems/scoring.js';
import { cardEl } from './cardface.js';

export function lineById(id) {
  return LINES.find((l) => l.id === id) || null;
}

// Hypothetical board with `card` placed at idx (for preview chips/highlights).
export function boardWith(board, idx, card) {
  const copy = board.slice();
  copy[idx] = card;
  return copy;
}

const SHORT_LABEL = {
  royal: 'Royal Flush', straightflush: 'Str. Flush', quads: 'Quads',
  fullhouse: 'Full House', flush: 'Flush', straight: 'Straight',
  trips: 'Trips', twopair: 'Two Pair', pair: 'Pair', high: 'High Card',
};
function shortLabel(result) {
  if (!result) return '—';
  if (result.complete && SHORT_LABEL[result.category]) return SHORT_LABEL[result.category];
  return String(result.label || '—')
    .replace('open straight draw', 'straight draw')
    .replace('three of a kind draw', 'trips draw');
}

const WIND_ARROW = { d0: '↘', d1: '↙' };

function chipEl(line, result, previewResult, contract) {
  const chip = document.createElement('div');
  chip.className = 'line-chip';
  chip.dataset.lineId = line.id;
  const shown = previewResult || result;
  const isDiag = line.kind === 'diag';
  const storm = isDiag && contract && contract.modifier === 'storm';
  if (isDiag) chip.classList.add('diag');
  if (storm) chip.classList.add('storm');
  if (shown && shown.complete) chip.classList.add('complete');
  if (shown && shown.complete && shown.points > 0) chip.classList.add('scoring');
  if (previewResult) chip.classList.add('preview');
  const label = shortLabel(shown);
  // Diagonal chips carry a drifting wind arrow + the half/full rule; plain
  // incomplete lines show just the draw name (no repetitive subtext).
  const wind = isDiag
    ? `<span class="wind-arrow ${line.id}" aria-hidden="true">${WIND_ARROW[line.id]}</span> `
    : '';
  const windRule = storm ? 'FULL' : '½';
  let pts;
  if (previewResult && previewResult.complete) {
    const delta = previewResult.points - (result && result.complete ? result.points : 0);
    pts = `${wind}${previewResult.points} pts${isDiag ? ` ${windRule}` : ''} <span class="chip-delta">${delta >= 0 ? '+' : ''}${delta}</span>`;
  } else if (shown && shown.complete) {
    pts = `${wind}${shown.points} pts${isDiag ? ` ${windRule}` : ''}`;
  } else if (isDiag) {
    pts = `${wind}crosswind ${windRule}`;
  } else {
    pts = '';
  }
  chip.title = `${line.label}: ${shown ? shown.label : '—'}`;
  chip.innerHTML = `<span class="chip-label">${label}</span>` +
    (pts ? `<span class="chip-pts">${pts}</span>` : '');
  return chip;
}

// Wind direction shown at the four board corners (diagonal flow direction).
const CORNER_WIND = { 0: ['↘', 'tl'], 4: ['↙', 'tr'], 20: ['↗', 'bl'], 24: ['↖', 'br'] };
function addCornerWind(el, idx, storm) {
  const w = CORNER_WIND[idx];
  if (!w) return;
  const g = document.createElement('span');
  g.className = `corner-wind ${w[1]}${storm ? ' storm' : ''}`;
  g.textContent = w[0];
  g.title = storm ? 'Storm crosswind — diagonals score full' : 'Crosswind diagonal — scores half';
  el.appendChild(g);
}

function cellEl(board, idx, opts) {
  const cell = board[idx];
  const el = document.createElement('div');
  el.className = 'cell';
  el.dataset.cell = String(idx);
  if (cell === 'blocked') {
    el.classList.add('blocked');
    el.innerHTML = '<span class="reef-glyph">≋</span><span class="reef-word">REEF</span>';
    el.title = 'Reef — no card can be placed here';
    if (opts.windCorners) addCornerWind(el, idx, opts.storm);
    return el;
  }
  const card = cellCard(cell);
  const fixed = !!(cell && typeof cell === 'object' && cell.fixed);
  if (card) {
    el.appendChild(cardEl(card, { mini: !!opts.mini, fixed }));
  } else {
    if (opts.previewIdx === idx && opts.previewCard) {
      el.appendChild(cardEl(opts.previewCard, { mini: !!opts.mini, ghost: true }));
    } else if (!opts.mini) {
      const star = document.createElement('span');
      star.className = 'cell-star';
      star.textContent = idx === 12 ? '✦' : '·';
      el.appendChild(star);
      const coord = document.createElement('span');
      coord.className = 'cell-coord';
      coord.textContent = `${'ABCDE'[idx % 5]}${Math.floor(idx / 5) + 1}`;
      el.appendChild(coord);
    } else {
      const star = document.createElement('span');
      star.className = 'cell-star';
      star.textContent = '·';
      el.appendChild(star);
    }
  }
  if (opts.windCorners) addCornerWind(el, idx, opts.storm);
  if (opts.playable && isPlayable(board, idx)) el.classList.add('playable');
  if (opts.cursorIdx === idx) el.classList.add('cursor');
  if (opts.justPlaced === idx) el.classList.add('just-placed');
  if (opts.highlightCells && opts.highlightCells.has(idx)) el.classList.add('in-preview-line');
  return el;
}

// renderBoard(el, state, ui): player board + row/column/diagonal line chips.
// ui: {hoverIdx, cursorIdx, previewCard, justPlaced, onHover(idx|null), onClick(idx)}
export function renderBoard(el, state, ui = {}) {
  el.innerHTML = '';
  const contract = state.contract;
  const board = state.board;
  const previewIdx = (ui.hoverIdx != null && ui.previewCard && isPlayable(board, ui.hoverIdx))
    ? ui.hoverIdx : null;
  const previewBoard = previewIdx != null ? boardWith(board, previewIdx, ui.previewCard) : null;
  const previewLines = new Set();
  const highlightCells = new Set();
  if (previewIdx != null) {
    for (const line of LINES) {
      if (line.cells.includes(previewIdx)) {
        previewLines.add(line.id);
        line.cells.forEach((c) => highlightCells.add(c));
      }
    }
  }
  const results = {};
  const previewResults = {};
  for (const line of LINES) {
    results[line.id] = lineResult(board, line, contract);
    if (previewBoard && previewLines.has(line.id)) {
      previewResults[line.id] = lineResult(previewBoard, line, contract);
    }
  }

  const wrap = document.createElement('div');
  wrap.className = 'board-with-chips';

  const diag0 = lineById('d0');
  const diag1 = lineById('d1');
  const tl = document.createElement('div'); tl.className = 'diag-chip';
  tl.appendChild(chipEl(diag0, results.d0, previewResults.d0, contract));
  const tr = document.createElement('div'); tr.className = 'diag-chip';
  tr.appendChild(chipEl(diag1, results.d1, previewResults.d1, contract));
  const topMid = document.createElement('div');
  topMid.className = 'crosswind-banner' + (contract.modifier === 'storm' ? ' storm' : '');
  topMid.innerHTML = contract.modifier === 'storm'
    ? '<span class="wind-arrow d0">↘</span> STORM — DIAGONALS SCORE FULL <span class="wind-arrow d1">↙</span>'
    : '<span class="wind-arrow d0">↘</span> CROSSWIND DIAGONALS SCORE HALF <span class="wind-arrow d1">↙</span>';
  wrap.append(tl, topMid, tr);

  const leftPad = document.createElement('div');
  const grid = document.createElement('div');
  grid.className = 'board-grid';
  for (let idx = 0; idx < 25; idx++) {
    const cell = cellEl(board, idx, {
      playable: true, previewIdx, previewCard: ui.previewCard,
      cursorIdx: ui.cursorIdx, justPlaced: ui.justPlaced, highlightCells,
      windCorners: true, storm: contract.modifier === 'storm',
    });
    if (isPlayable(board, idx)) {
      // Hover preview is mouse-only; touch/pen taps go through onClick with
      // their pointerType so main can do tap-to-preview, tap-again-to-place.
      cell.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'mouse') ui.onHover && ui.onHover(idx);
      });
      cell.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'mouse') ui.onHover && ui.onHover(null);
      });
      cell.addEventListener('click', (e) => ui.onClick && ui.onClick(idx, e.pointerType || 'mouse'));
    }
    grid.appendChild(cell);
  }
  const rowChips = document.createElement('div');
  rowChips.className = 'row-chips';
  for (let r = 0; r < 5; r++) {
    const line = lineById(`r${r}`);
    rowChips.appendChild(chipEl(line, results[line.id], previewResults[line.id], contract));
  }
  wrap.append(leftPad, grid, rowChips);

  const storm = contract.modifier === 'storm';
  const blPad = document.createElement('div');
  blPad.className = 'wind-pad' + (storm ? ' storm' : '');
  blPad.innerHTML = '<span class="wind-arrow d1">↙</span>';
  const colChips = document.createElement('div');
  colChips.className = 'col-chips';
  for (let c = 0; c < 5; c++) {
    const line = lineById(`c${c}`);
    colChips.appendChild(chipEl(line, results[line.id], previewResults[line.id], contract));
  }
  const brPad = document.createElement('div');
  brPad.className = 'wind-pad' + (storm ? ' storm' : '');
  brPad.innerHTML = '<span class="wind-arrow d0">↘</span>';
  wrap.append(blPad, colChips, brPad);

  el.appendChild(wrap);
  return wrap;
}

// renderRivalBoard(el, state, opts{justPlaced}): compact 5x5 of the rival board.
export function renderRivalBoard(el, state, opts = {}) {
  el.innerHTML = '';
  const grid = document.createElement('div');
  grid.className = 'mini-board';
  for (let idx = 0; idx < 25; idx++) {
    const cell = cellEl(state.rivalBoard, idx, { mini: true, justPlaced: opts.justPlaced });
    if (opts.justPlaced === idx) cell.classList.add('rival-flash');
    grid.appendChild(cell);
  }
  el.appendChild(grid);
  return grid;
}

// Plain mini board from a raw Board array (title demo, ledger best boards).
// opts.fullFace renders full pip faces (large title-demo cells).
export function renderPlainBoard(el, board, opts = {}) {
  el.innerHTML = '';
  const grid = document.createElement('div');
  grid.className = opts.className || 'mini-board';
  for (let idx = 0; idx < 25; idx++) {
    grid.appendChild(cellEl(board, idx, { mini: !opts.fullFace }));
  }
  el.appendChild(grid);
  return grid;
}
