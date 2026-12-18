// daily.js — the rotating Daily Crossing contract and random Free Sail contracts.
import { makeRng } from './rng.js';

const MODIFIER_ROTATION = [
  'suitwind', 'reef', 'anchors', 'storm',
  'rankcap', 'centrewild', 'lowball', 'nodiscard',
];
const SUITS = ['S', 'H', 'D', 'C'];
const HARBOURS = [
  'Gullwatch', 'Saltmere', 'Brinehaven', 'Fogbell',
  'Tidegate', 'Lantern Quay', 'Rookwater', 'Amber Shoal',
];
const RIVALS = [
  'Master Wren', 'Captain Hollis', 'Widow Marr', 'Old Fenwick',
  'Sister Bell', 'Harbourmaster Crowe', 'Madame Sable', 'Uncle Tern',
];

function tiersFor(modifier) {
  if (modifier === 'lowball') return [25, 40, 55, 75];
  if (modifier === 'centrewild') return [90, 130, 175, 220];
  if (modifier === 'reef') return [50, 80, 110, 145];
  if (modifier === 'rankcap') return [55, 85, 120, 155];
  return [60, 90, 125, 160];
}

function dateParts(date) {
  const d = date instanceof Date ? date : new Date(date || Date.now());
  return { y: d.getFullYear(), m: d.getMonth() + 1, day: d.getDate() };
}

export function dailySeed(date) {
  const { y, m, day } = dateParts(date);
  const mm = String(m).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return 'daily-' + y + '-' + mm + '-' + dd;
}

// A contract-shaped daily challenge; the modifier rotates by calendar day.
export function dailyContract(date) {
  const { y, m, day } = dateParts(date);
  const dayNumber = Math.floor(Date.UTC(y, m - 1, day) / 86400000);
  const modifier = MODIFIER_ROTATION[((dayNumber % 8) + 8) % 8];
  const seed = dailySeed(date);
  return {
    id: seed,
    n: 0,
    harbour: 'Daily Crossing',
    title: 'The Daily Crossing',
    chapter: 0,
    modifier,
    windSuit: modifier === 'suitwind' ? SUITS[((dayNumber % 4) + 4) % 4] : null,
    discards: modifier === 'nodiscard' ? 0 : 3,
    rivalSkill: 0.55 + (((dayNumber % 5) + 5) % 5) * 0.05,
    rivalName: RIVALS[((dayNumber % RIVALS.length) + RIVALS.length) % RIVALS.length],
    tiers: tiersFor(modifier),
    seed,
    brief: 'One crossing a day, same shoe for every keeper.',
  };
}

// A random one-off contract from any seed, for Free Sail mode.
export function freeContract(rngSeed) {
  const seed = String(rngSeed);
  const rng = makeRng('free-' + seed);
  const modifier = rng.pick(['none', ...MODIFIER_ROTATION]);
  return {
    id: 'free-' + seed,
    n: 0,
    harbour: rng.pick(HARBOURS),
    title: 'Free Sail',
    chapter: 0,
    modifier,
    windSuit: modifier === 'suitwind' ? rng.pick(SUITS) : null,
    discards: modifier === 'nodiscard' ? 0 : 3,
    rivalSkill: Math.round((0.35 + rng.next() * 0.5) * 100) / 100,
    rivalName: rng.pick(RIVALS),
    tiers: tiersFor(modifier),
    seed,
    brief: 'An open-water duel, no ledger stakes.',
  };
}
