# CROSSWIND COMPASS — duel of the harbour ledgers

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/kuroro0125/makefun-crosswind-compass/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/kuroro0125/makefun-crosswind-compass/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

**16 harbour contracts · 8 board modifiers · a rival harbourmaster on every
board · ledger meta with hand tally and best boards · daily crossing + free
sail.** Place 25 cards so all 12 lines — rows, columns and the two crosswind
diagonals — become poker hands, and beat the rival who fills their own compass
board beside you, their next cards face-up.

## How it plays

- Cards arrive one at a time from a seeded shoe. Click a cell to place the
  current card; hovering previews a ghost card and the exact gain of every
  line it touches. The next card is always peeked, the shoe count is shown.
- Every row and column scores as a five-card poker hand (pair 2 … royal 100).
  The two diagonals are **crosswind lines: half points**, a bonus you angle
  for rather than the board's centre of gravity.
- You have **3 discards** and full **undo**. After each placement the rival
  harbourmaster places on their own board — watch their hand and score, and
  finish ahead of them to clear the contract.
- Contracts bend the rules: reef-blocked cells, fixed anchor cards, a
  suit-wind that doubles rows, a rank-capped shoe, no discards, storm
  diagonals at full weight, lowball scoring, and a finale where the compass
  rose itself is wild.
- Progress saves locally: unlocks, stars, best scores, achievements, and a
  ledger recording every hand category you have made, your best board per
  harbour, and your seed history. A daily seeded crossing and a free-sail
  mode sit beside the campaign.

## Run it

Static files, no network, no build step. Serve `game/` with any static HTTP
server and open `index.html` in a desktop browser. Keyboard: arrows + Enter
to place, `D` discard, `U` undo, `H` help, `M` mute. `?seed=` reproduces a
shoe; `?selftest=1` runs the built-in test suite in the page.

`main.ts` (Node 22) is the make.fun hand-in program: it copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
kit's `buildDossier` from `vendor/makefun-game.ts`.

## Layout

- `game/js/data/` — contracts, modifiers, achievements, harbour chapters
- `game/js/systems/` — seeded shoe, hand evaluation, scoring, placement
  potential, rival AI, game state, save, daily, self-tests
- `game/js/ui/` — card faces, board + line chips, HUD, screens, audio, effects
- `screenshots/` — real renders of the game (`?shot=` scenes drive real state)

MIT licensed. Original idea, art, names and sounds; no betting or chips — a
placement duel that borrows hand names.
