// deck.js — builds the seeded card shoe a contract is played from.
import { makeRng } from './rng.js';

export const SUIT_IDS = ['S', 'H', 'D', 'C'];

// All distinct cards allowed under a contract (rankcap caps ranks at 10).
export function buildDeck(contract) {
  const maxRank = contract && contract.modifier === 'rankcap' ? 10 : 14;
  const cards = [];
  for (const suit of SUIT_IDS) {
    for (let rank = 2; rank <= maxRank; rank++) {
      cards.push({ rank, suit });
    }
  }
  return cards;
}

// A shuffled shoe: 52 cards normally, 36 under rankcap.
export function buildShoe(rng, contract) {
  return rng.shuffle(buildDeck(contract));
}

// Deterministic shoe for a seed string: same seed, same order, every time.
export function shoeFor(seed, contract) {
  return buildShoe(makeRng(seed), contract);
}

// Compact code for a card, e.g. {rank:12,suit:'S'} -> 'QS'.
export function cardCode(card) {
  if (!card) return null;
  const r = card.rank <= 10 ? String(card.rank) : 'JQKA'[card.rank - 11];
  return r + card.suit;
}
