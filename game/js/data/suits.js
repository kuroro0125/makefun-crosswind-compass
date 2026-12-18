// Suit and rank display data: glyphs, names, colours, and card naming helpers.

export const SUITS = {
  S: { glyph: '♠', name: 'Spades', letter: 'S', color: '#2b3a67' },
  H: { glyph: '♥', name: 'Hearts', letter: 'H', color: '#b4232e' },
  D: { glyph: '♦', name: 'Diamonds', letter: 'D', color: '#b45f06' },
  C: { glyph: '♣', name: 'Clubs', letter: 'C', color: '#0b6e4f' },
};

export const SUIT_IDS = ['S', 'H', 'D', 'C'];

const RANK_LABELS = {
  2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10',
  11: 'J', 12: 'Q', 13: 'K', 14: 'A',
};

const RANK_NAMES = {
  2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven',
  8: 'Eight', 9: 'Nine', 10: 'Ten', 11: 'Jack', 12: 'Queen', 13: 'King',
  14: 'Ace',
};

export function rankLabel(rank) {
  return RANK_LABELS[rank] ?? String(rank);
}

export function rankName(rank) {
  return RANK_NAMES[rank] ?? String(rank);
}

// Short form, e.g. 'Q♠' or '10♥'. Shape, letter, and colour all carry the suit.
export function cardName(card) {
  if (!card) return '—';
  const suit = SUITS[card.suit];
  return `${rankLabel(card.rank)}${suit ? suit.glyph : card.suit}`;
}

// Long form, e.g. 'Queen of Spades'.
export function cardLongName(card) {
  if (!card) return 'Empty';
  const suit = SUITS[card.suit];
  return `${rankName(card.rank)} of ${suit ? suit.name : card.suit}`;
}
