// hands.js — poker-hand evaluation for complete and partial 4/5-card lines.

const POINTS_5 = {
  royal: 100, straightflush: 75, quads: 50, fullhouse: 25, flush: 20,
  straight: 15, trips: 10, twopair: 5, pair: 2, high: 0,
};
const POINTS_4 = {
  royal: 40, straightflush: 40, quads: 50, fullhouse: 0, flush: 15,
  straight: 10, trips: 10, twopair: 5, pair: 2, high: 0,
};
const POINTS_LOWBALL = {
  royal: 0, straightflush: 0, quads: 0, fullhouse: 0, flush: 0,
  straight: 0, trips: 1, twopair: 3, pair: 6, high: 10,
};
const LABELS = {
  royal: 'Royal Flush', straightflush: 'Straight Flush',
  quads: 'Four of a Kind', fullhouse: 'Full House', flush: 'Flush',
  straight: 'Straight', trips: 'Three of a Kind', twopair: 'Two Pair',
  pair: 'Pair', high: 'High Card',
};

function rankCounts(cards) {
  const counts = new Map();
  for (const c of cards) counts.set(c.rank, (counts.get(c.rank) || 0) + 1);
  return counts;
}

// Distinct ranks form a straight (ace may play low: A-2-3-4-5 / A-2-3-4).
function isStraightRanks(ranks) {
  const uniq = [...new Set(ranks)];
  if (uniq.length !== ranks.length) return false;
  const sorted = uniq.slice().sort((a, b) => a - b);
  if (sorted[sorted.length - 1] - sorted[0] === sorted.length - 1) return true;
  // Ace-low: swap the ace (14) for 1 and test again.
  if (sorted.includes(14)) {
    const low = sorted.map((r) => (r === 14 ? 1 : r)).sort((a, b) => a - b);
    return low[low.length - 1] - low[0] === low.length - 1;
  }
  return false;
}

// Could these distinct ranks still become a 5-card straight?
export function fitsStraightSpan(ranks) {
  const uniq = [...new Set(ranks)];
  if (uniq.length !== ranks.length) return false;
  const sorted = uniq.slice().sort((a, b) => a - b);
  if (sorted[sorted.length - 1] - sorted[0] <= 4) return true;
  if (sorted.includes(14)) {
    const low = sorted.map((r) => (r === 14 ? 1 : r)).sort((a, b) => a - b);
    return low[low.length - 1] - low[0] <= 4;
  }
  return false;
}

function drawLabel(cards) {
  if (cards.length === 0) return '—';
  const counts = [...rankCounts(cards).values()].sort((a, b) => b - a);
  if (counts[0] >= 3) return 'trips draw';
  if (counts[0] === 2 && counts[1] === 2) return 'two pair draw';
  if (counts[0] === 2) return 'pair draw';
  const suitCounts = {};
  for (const c of cards) suitCounts[c.suit] = (suitCounts[c.suit] || 0) + 1;
  if (Math.max(...Object.values(suitCounts)) >= 3) return 'flush draw';
  if (cards.length >= 3 && fitsStraightSpan(cards.map((c) => c.rank))) {
    return 'open straight draw';
  }
  return '—';
}

// Evaluate a line's cards. Complete = 4 or 5 cards, no nulls.
// Anything else is 'incomplete' with a draw label and 0 points.
export function evaluateCards(cards, opts = {}) {
  const present = (cards || []).filter(Boolean);
  const complete =
    present.length === (cards || []).length &&
    (present.length === 4 || present.length === 5);
  if (!complete) {
    return {
      category: 'incomplete',
      label: drawLabel(present),
      points: 0,
      complete: false,
    };
  }

  const counts = [...rankCounts(present).values()].sort((a, b) => b - a);
  const flush = present.every((c) => c.suit === present[0].suit);
  const straight = isStraightRanks(present.map((c) => c.rank));
  const ranks = present.map((c) => c.rank);
  const royal =
    present.length === 5 && flush && Math.min(...ranks) === 10 && straight;

  let category;
  if (royal) category = 'royal';
  else if (straight && flush) category = 'straightflush';
  else if (counts[0] === 4) category = 'quads';
  else if (counts[0] === 3 && counts[1] === 2) category = 'fullhouse';
  else if (flush) category = 'flush';
  else if (straight) category = 'straight';
  else if (counts[0] === 3) category = 'trips';
  else if (counts[0] === 2 && counts[1] === 2) category = 'twopair';
  else if (counts[0] === 2) category = 'pair';
  else category = 'high';

  const table = opts.lowball
    ? POINTS_LOWBALL
    : present.length === 4
      ? POINTS_4
      : POINTS_5;
  return {
    category,
    label: LABELS[category],
    points: table[category],
    complete: true,
  };
}
