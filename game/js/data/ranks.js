// Ledger-keeper rank ladder, the hand scoring table, and tier names.

export const RANKS = [
  { minWins: 0, title: 'Ledger Apprentice' },
  { minWins: 1, title: 'Harbour Clerk' },
  { minWins: 4, title: 'Tide Accountant' },
  { minWins: 8, title: 'Master of the Crosswinds' },
  { minWins: 12, title: 'Grand Ledger-Keeper' },
  { minWins: 16, title: 'Keeper of the Compass Crown' },
];

export const HAND_TABLE = [
  { category: 'royal', label: 'Royal Flush', points: 100, example: 'A♠ K♠ Q♠ J♠ 10♠' },
  { category: 'straightflush', label: 'Straight Flush', points: 75, example: '9♥ 8♥ 7♥ 6♥ 5♥' },
  { category: 'quads', label: 'Four of a Kind', points: 50, example: 'Q♠ Q♥ Q♦ Q♣ 7♠' },
  { category: 'fullhouse', label: 'Full House', points: 25, example: 'J♠ J♥ J♦ 4♣ 4♠' },
  { category: 'flush', label: 'Flush', points: 20, example: 'K♦ 9♦ 6♦ 3♦ 2♦' },
  { category: 'straight', label: 'Straight', points: 15, example: '8♣ 7♠ 6♥ 5♦ 4♣' },
  { category: 'trips', label: 'Three of a Kind', points: 10, example: '5♠ 5♥ 5♦ K♣ 9♠' },
  { category: 'twopair', label: 'Two Pair', points: 5, example: 'K♠ K♥ 3♦ 3♣ 8♠' },
  { category: 'pair', label: 'Pair', points: 2, example: 'A♠ A♥ 9♦ 6♣ 3♠' },
  { category: 'high', label: 'High Card', points: 0, example: 'A♠ K♥ 9♦ 6♣ 3♠' },
];

export const TIER_NAMES = ['Bronze', 'Silver', 'Gold', 'Compass'];
