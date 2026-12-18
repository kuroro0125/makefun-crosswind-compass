// Modifier definitions: player-facing names, glyphs, and rule explanations.

export const MODIFIERS = [
  {
    id: 'none',
    name: 'Fair Weather',
    glyph: '○',
    desc: 'Standard rules. Rows and columns score in full; the two crosswind diagonals score half, rounded down. You have 3 discards.',
  },
  {
    id: 'reef',
    name: 'Reef',
    glyph: '≋',
    desc: 'Two cells are blocked by reef and cannot hold cards. Any line through a reef is scored as a four-card hand.',
  },
  {
    id: 'anchors',
    name: 'Anchors',
    glyph: '⚓',
    desc: 'Three anchor cards are fixed to your board before the first draw. They cannot be moved, so build your lines around them.',
  },
  {
    id: 'suitwind',
    name: 'Suitwind',
    glyph: '≀',
    desc: 'A wind of one suit is blowing. Any row holding three or more cards of the wind suit scores double points.',
  },
  {
    id: 'rankcap',
    name: 'Rank Cap',
    glyph: '⌒',
    desc: 'The shoe holds only ranks 2 to 10, 36 cards in all. With no court cards, straights and flushes come more easily.',
  },
  {
    id: 'nodiscard',
    name: 'No Discards',
    glyph: '⊘',
    desc: 'You have no discards at all. Every card you are dealt must be placed somewhere on the board.',
  },
  {
    id: 'centrewild',
    name: 'Centre Wild',
    glyph: '✦',
    desc: 'The card in the centre cell is wild in all four lines through it, counting as whichever rank and suit helps each line most.',
  },
  {
    id: 'storm',
    name: 'Storm',
    glyph: 'ϟ',
    desc: 'A storm fills the crosswinds: both diagonal lines score full points instead of half. Aim your best hands diagonally.',
  },
  {
    id: 'lowball',
    name: 'Lowball',
    glyph: '▽',
    desc: 'Low hands win. A mismatched high-card line scores 10 and a pair 6, while two pair, trips, and anything better score almost nothing.',
  },
];

export const MODIFIER_BY_ID = Object.fromEntries(
  MODIFIERS.map((modifier) => [modifier.id, modifier]),
);
