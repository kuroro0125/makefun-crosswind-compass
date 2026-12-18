// save.js — persistent progress (localStorage in browser, memory fallback in node).

export const SAVE_KEY = 'crosswind-compass-save-v1';

let memorySave = null;

export function defaultSave() {
  return {
    unlocked: 1,
    stars: {},
    best: {},
    wins: 0,
    losses: 0,
    achievements: [],
    dailyDone: '',
    dailyBest: 0,
    freeWins: 0,
    ledger: {
      handTally: {},
      bestBoards: {},
      seeds: [],
    },
    settings: { muted: false },
  };
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function storage() {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch (e) {
    // Storage may throw in sandboxed frames; fall through to memory.
  }
  return null;
}

// Load the save, merged over defaults so older shapes stay readable.
export function loadSave() {
  let raw = null;
  const store = storage();
  if (store) {
    try {
      raw = store.getItem(SAVE_KEY);
    } catch (e) {
      raw = null;
    }
  }
  if (!raw && memorySave) return clone(memorySave);
  if (!raw) return defaultSave();
  try {
    const parsed = JSON.parse(raw);
    const base = defaultSave();
    const merged = { ...base, ...parsed };
    merged.ledger = { ...base.ledger, ...(parsed.ledger || {}) };
    merged.settings = { ...base.settings, ...(parsed.settings || {}) };
    return merged;
  } catch (e) {
    return defaultSave();
  }
}

export function storeSave(save) {
  memorySave = clone(save);
  const store = storage();
  if (store) {
    try {
      store.setItem(SAVE_KEY, JSON.stringify(save));
    } catch (e) {
      // Memory copy above still holds for this session.
    }
  }
  return save;
}
