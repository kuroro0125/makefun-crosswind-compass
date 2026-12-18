// rival.js — the rival harbourmaster's placement brain and full-game simulation.
import { makeRng } from './rng.js';
import { shoeFor } from './deck.js';
import { emptyBoard, boardFull, fixedCards } from './board.js';
import { boardScore } from './scoring.js';
import { bestPlacements } from './potential.js';

// Remove fixed anchor cards from a shoe so no exact card appears twice.
export function shoeWithoutFixed(shoe, board) {
  const fixed = fixedCards(board);
  if (fixed.length === 0) return shoe.slice();
  return shoe.filter(
    (c) => !fixed.some((f) => f.rank === c.rank && f.suit === c.suit),
  );
}

// One rival decision. state: {board, shoe, shoeIdx, discardsLeft, contract, rng}
export function rivalMove(state) {
  const { board, shoe, shoeIdx, discardsLeft, contract, rng } = state;
  const card = shoe[shoeIdx];
  if (!card || boardFull(board)) return { action: 'discard' };

  const placements = bestPlacements(board, card, contract);
  if (placements.length === 0) return { action: 'discard' };
  const best = placements[0];

  // Throw away a card that helps nowhere, if the shoe can spare it.
  const cellsLeft = placements.length;
  const cardsLeft = shoe.length - shoeIdx;
  if (best.gain < 1.5 && discardsLeft > 0 && cardsLeft > cellsLeft) {
    return { action: 'discard' };
  }

  const skill = contract && typeof contract.rivalSkill === 'number'
    ? contract.rivalSkill
    : 0.5;
  if (rng && rng.chance(skill)) {
    return { action: 'place', idx: best.idx };
  }
  // Off its best game: a weighted pick among the top few cells.
  const top = placements.slice(0, Math.min(5, placements.length));
  if (!rng || top.length === 1) return { action: 'place', idx: top[0].idx };
  const weights = [5, 4, 3, 2, 1].slice(0, top.length);
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = rng.next() * total;
  for (let i = 0; i < top.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return { action: 'place', idx: top[i].idx };
  }
  return { action: 'place', idx: top[top.length - 1].idx };
}

// Play a whole rival game solo (selftests and staged scenes).
export function simulateRival(contract, seed) {
  const board = emptyBoard(contract, makeRng(seed + '-rival-board'));
  const shoe = shoeWithoutFixed(shoeFor(seed + '-rival', contract), board);
  const rng = makeRng(seed + '-rival-ai');
  let shoeIdx = 0;
  let discardsLeft = contract ? contract.discards : 3;
  let discardsUsed = 0;

  let guard = 0;
  while (!boardFull(board) && shoeIdx < shoe.length && guard++ < 200) {
    const move = rivalMove({ board, shoe, shoeIdx, discardsLeft, contract, rng });
    if (move.action === 'discard' && discardsLeft > 0) {
      discardsLeft--;
      discardsUsed++;
      shoeIdx++;
    } else if (move.action === 'place') {
      board[move.idx] = shoe[shoeIdx];
      shoeIdx++;
    } else {
      // No discards left and nowhere sensible: place at the best cell anyway.
      const placements = bestPlacements(board, shoe[shoeIdx], contract);
      if (placements.length === 0) break;
      board[placements[0].idx] = shoe[shoeIdx];
      shoeIdx++;
    }
  }
  return { board, score: boardScore(board, contract).total, discardsUsed };
}
