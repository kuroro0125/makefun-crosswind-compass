// potential.js — heuristic value of partial lines, driving greedy play and previews.
import { LINES, LINE_BY_ID, LINES_BY_CELL, cellCard, isPlayable } from './board.js';
import { evaluateCards, fitsStraightSpan } from './hands.js';
import { lineCards, lineResult } from './scoring.js';

// Unwrap a cell-ish value to a Card or null.
function asCard(v) {
  if (!v || v === 'blocked') return null;
  if (v.fixed && v.card) return v.card;
  if (typeof v.rank === 'number' && v.suit) return v;
  return null;
}

function groupCounts(cards, key) {
  const counts = new Map();
  for (const c of cards) counts.set(c[key], (counts.get(c[key]) || 0) + 1);
  return [...counts.values()].sort((a, b) => b - a);
}

// Heuristic worth of a partial line's present cards (nulls ignored).
// Complete lines return their category points; placementGain converts a
// completion into (final points - potential before) so nothing double-counts.
export function linePotential(cards, contract) {
  const present = (cards || []).map(asCard).filter(Boolean);
  const k = present.length;
  if (k === 0) return 0;
  const modifier = contract ? contract.modifier : 'none';

  if (k >= 4 && present.length === (cards || []).filter((c) => c !== 'blocked').length) {
    return evaluateCards(present, { lowball: modifier === 'lowball' }).points;
  }

  const rankGroups = groupCounts(present, 'rank');
  const suitGroups = groupCounts(present, 'suit');
  const maxSuit = suitGroups[0] || 0;
  const flushAlive = maxSuit === k && k >= 2;
  const straightAlive =
    k >= 2 && fitsStraightSpan(present.map((c) => c.rank));

  if (modifier === 'lowball') {
    // Lowball inverts everything: low, distinct, mixed, spread-out is good.
    let v = [0, 2.2, 3.4, 3.0, 2.0][k] || 2.0;
    for (const c of present) v += Math.max(0, 9 - c.rank) * 0.22;
    if (rankGroups[0] >= 3) v -= 7;
    else if (rankGroups[0] === 2 && rankGroups[1] === 2) v -= 5;
    else if (rankGroups[0] === 2) v -= 3.4;
    if (flushAlive) v -= [0, 0, 0.8, 2.4, 5][k] || 0;
    if (straightAlive) v -= [0, 0, 0.6, 1.8, 4][k] || 0;
    v += (suitGroups.length - 1) * 0.35;
    return v;
  }

  // Base worth of a line with k cards and no particular draw: more cards
  // with nothing going on means fewer chances left to fix it.
  let v = [0, 1.7, 2.7, 2.3, 1.3][k] || 1.3;

  // Rank groups: the backbone of scoring.
  if (rankGroups[0] >= 4) v += 46;
  else if (rankGroups[0] === 3) v += 8.6;
  else if (rankGroups[0] === 2 && rankGroups[1] === 2) v += 5.4;
  else if (rankGroups[0] === 2) v += [0, 0, 4.6, 4.0, 3.2][k] || 3.2;

  // Flush draw: only alive while every card shares the suit.
  if (flushAlive) v += [0, 0, 1.1, 3.2, 8.5][k] || 0;
  // Straight draw: distinct ranks inside one 5-span (ace-low included).
  if (straightAlive) v += [0, 0, 0.8, 2.4, 6.8][k] || 0;

  // High cards are a gentle tiebreak (they pair into the same points, but
  // they keep straight/flush doors open at the top end).
  for (const c of present) v += Math.max(0, c.rank - 9) * 0.04;
  return v;
}

// Gain from placing `card` at `idx`: potential movement on every line
// through the cell, with completed lines cashed out at their final points.
// Diagonal movement is halved (crosswind), matching their scoring.
export function placementGain(board, idx, card, contract) {
  if (!isPlayable(board, idx) || !card) return -Infinity;
  const modifier = contract ? contract.modifier : 'none';
  let gain = 0;

  for (const lineId of LINES_BY_CELL[idx]) {
    const line = LINE_BY_ID[lineId];
    const before = lineCards(board, line);
    const afterBoard = board.slice();
    afterBoard[idx] = card;
    const after = lineCards(afterBoard, line);
    const afterResult = lineResult(afterBoard, line, contract);

    let delta;
    if (afterResult.complete) {
      delta = afterResult.points - linePotential(before, contract);
    } else {
      delta = linePotential(after, contract) - linePotential(before, contract);
      if (line.kind === 'diag' && modifier !== 'storm') delta *= 0.5;
      // Suitwind rows: steer wind-suit cards together toward the double.
      if (modifier === 'suitwind' && line.kind === 'row' && contract.windSuit) {
        const countAfter = after.filter((c) => c && c.suit === contract.windSuit).length;
        const countBefore = before.filter((c) => c && c.suit === contract.windSuit).length;
        const windValue = (n) => (n >= 3 ? 2.4 : n === 2 ? 0.9 : 0);
        delta += windValue(countAfter) - windValue(countBefore);
      }
      // Centrewild lines through a filled centre are quietly stronger.
      if (modifier === 'centrewild' && line.cells.includes(12) && cellCard(afterBoard[12])) {
        delta += 0.35;
      }
    }
    gain += delta;
  }
  return gain;
}

// Every playable cell ranked by placement gain, best first.
export function bestPlacements(board, card, contract) {
  const out = [];
  for (let i = 0; i < 25; i++) {
    if (isPlayable(board, i)) {
      out.push({ idx: i, gain: placementGain(board, i, card, contract) });
    }
  }
  out.sort((a, b) => b.gain - a.gain || a.idx - b.idx);
  return out;
}

export { LINES };
