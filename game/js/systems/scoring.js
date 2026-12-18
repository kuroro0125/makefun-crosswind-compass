// scoring.js — final line points (diagonal half, suitwind, centrewild, lowball) and tiers.
import { LINES, cellCard } from './board.js';
import { evaluateCards } from './hands.js';

const CENTRE = 12;
const SUITS = ['S', 'H', 'D', 'C'];

// Cards of a line in cell order, blocked cells dropped, empties as null.
export function lineCards(board, line) {
  const cards = [];
  for (const idx of line.cells) {
    if (board[idx] === 'blocked') continue;
    cards.push(cellCard(board[idx]));
  }
  return cards;
}

// Best substitution for a wild centre card: try all 52 rank/suit pairs.
function evaluateWild(cards, wildPos, lowball) {
  let best = null;
  for (const suit of SUITS) {
    for (let rank = 2; rank <= 14; rank++) {
      const trial = cards.slice();
      trial[wildPos] = { rank, suit };
      const result = evaluateCards(trial, { lowball });
      if (!best || result.points > best.points) best = result;
    }
  }
  return best;
}

// A line's hand result with final points after modifier adjustments.
export function lineResult(board, line, contract) {
  const modifier = contract ? contract.modifier : 'none';
  const lowball = modifier === 'lowball';
  const cards = lineCards(board, line);

  let result;
  const centrePos = line.cells.indexOf(CENTRE);
  if (
    modifier === 'centrewild' &&
    centrePos >= 0 &&
    cards.every(Boolean) &&
    cellCard(board[CENTRE])
  ) {
    // Position of the centre within the (blocked-filtered) card list.
    let pos = -1;
    let seen = -1;
    for (const idx of line.cells) {
      if (board[idx] === 'blocked') continue;
      seen++;
      if (idx === CENTRE) pos = seen;
    }
    result = evaluateWild(cards, pos, lowball);
  } else {
    result = evaluateCards(cards, { lowball });
  }

  let points = result.points;
  if (result.complete) {
    if (
      modifier === 'suitwind' &&
      line.kind === 'row' &&
      contract.windSuit &&
      cards.filter((c) => c && c.suit === contract.windSuit).length >= 3
    ) {
      points *= 2;
    }
    if (line.kind === 'diag' && modifier !== 'storm') {
      points = Math.floor(points / 2);
    }
  }

  return { ...result, points, basePoints: result.points, lineId: line.id };
}

// Total of completed lines only, plus every line's result.
export function boardScore(board, contract) {
  const lines = LINES.map((line) => ({ lineId: line.id, ...lineResult(board, line, contract) }));
  const total = lines.reduce((sum, l) => sum + (l.complete ? l.points : 0), 0);
  return { total, lines };
}

// The live projected score is exactly the completed-lines total so far:
// incomplete lines contribute nothing until they close.
export function projectedScore(board, contract) {
  return boardScore(board, contract);
}

// How many of the contract's four tiers a score reaches (0..4).
export function tierFor(score, contract) {
  if (!contract || !contract.tiers) return 0;
  return contract.tiers.reduce((n, t) => n + (score >= t ? 1 : 0), 0);
}

// Stars for a finished game: win 1, silver tier 2, gold tier or +40 margin 3.
export function starsFor(score, rivalScore, contract) {
  if (score <= rivalScore) return 0;
  let stars = 1;
  const tiers = (contract && contract.tiers) || [];
  if (tiers[1] !== undefined && score >= tiers[1]) stars = 2;
  if ((tiers[2] !== undefined && score >= tiers[2]) || score - rivalScore >= 40) {
    stars = 3;
  }
  return stars;
}
