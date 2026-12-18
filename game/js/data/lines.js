// Player-facing copy: tagline, how-to-play steps, and harbourmaster banter.

export const TITLE_TAGLINE =
  'Place every card. Mind the crosswinds. Outscore the harbourmaster.';

export const HOW_TO = [
  'Cards arrive one at a time from the shoe. Click an empty cell to place the card you are holding.',
  'Your 5x5 board makes 12 lines at once: 5 rows, 5 columns, and 2 crosswind diagonals. Every completed line scores as a poker hand.',
  'Crosswind diagonals score half points, rounded down, unless a Storm contract says otherwise. Put your strongest hands in rows and columns.',
  'You have 3 discards per game to throw away a card that fits nowhere. Discarding does not give the rival a move.',
  'The rival harbourmaster fills their own board beside you, and their next three cards are face-up in their hand. Finish with the higher score to clear the contract.',
  'Hover any empty cell to preview it: the ghost card and the line-by-line score changes show exactly what that placement would do.',
  'Made a mess of a placement? Undo takes back your last card and the rival moves it triggered. There is no penalty but pride.',
];

export const WIN_LINES = [
  'The ledger balances in your favour. The harbour is yours.',
  'Signed, sealed, and scored. A fine day’s keeping.',
  'The rival closes their book with a nod. Well played.',
  'Every line accounted for, and the total is yours.',
  'The tide, the wind, and the arithmetic all agree: you win.',
  'Another harbour entered in your ledger, in your own hand.',
];

export const LOSS_LINES = [
  'The rival’s total stands higher. The ledger keeps the score honestly.',
  'Close, but the crosswinds took their share this time.',
  'Their book closes on the bigger number. Study it and sail again.',
  'A loss entered plainly is still a lesson earned.',
  'The harbourmaster keeps this harbour, for now.',
  'The cards were fair; the placement was not quite enough.',
];

export const RIVAL_TAUNTS = [
  '“Mind your diagonals, keeper. They pay half, remember?”',
  '“My ledger is pulling ahead. Can yours keep up?”',
  '“That card deserved a better home than that.”',
  '“I have kept this harbour for twenty years. You will not take it today.”',
  '“A flush there? Bold. Wasteful, but bold.”',
  '“Count again. My total is not going anywhere.”',
  '“The wind favours the patient. And the patient is me.”',
  '“Place carefully now. The gap is growing.”',
];

export const PLACE_LINES = [
  'Entered in the ledger.',
  'A snug berth for that one.',
  'The lines shift around it.',
  'Noted, placed, and counted.',
  'That card knows where it lives now.',
  'One cell closer to a full board.',
];
