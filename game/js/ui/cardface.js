// Builds DOM card faces: corners, pip layouts, face-card art, suit colours.
import { SUITS, rankLabel } from '../data/suits.js';

// Pip layouts as [x%, y%] for ranks 2..10 (classic three-column arrangement).
const L = 28, C = 50, R = 72;
const PIP_LAYOUTS = {
  2: [[C, 18], [C, 82]],
  3: [[C, 18], [C, 50], [C, 82]],
  4: [[L, 18], [R, 18], [L, 82], [R, 82]],
  5: [[L, 18], [R, 18], [C, 50], [L, 82], [R, 82]],
  6: [[L, 18], [R, 18], [L, 50], [R, 50], [L, 82], [R, 82]],
  7: [[L, 16], [R, 16], [C, 33], [L, 50], [R, 50], [L, 84], [R, 84]],
  8: [[L, 16], [R, 16], [C, 33], [L, 50], [R, 50], [C, 67], [L, 84], [R, 84]],
  9: [[L, 15], [R, 15], [L, 38], [R, 38], [C, 50], [L, 62], [R, 62], [L, 85], [R, 85]],
  10: [[L, 15], [R, 15], [C, 27], [L, 38], [R, 38], [L, 62], [R, 62], [C, 73], [L, 85], [R, 85]],
};
const FACE_BAND = { 11: 'Jack', 12: 'Queen', 13: 'King' };

export function pipPositions(rank) {
  return (PIP_LAYOUTS[rank] || []).map(([x, y]) => ({ x, y, flip: y > 50 }));
}

export function suitInfo(suit) {
  return SUITS[suit] || { glyph: '?', name: suit, letter: suit, color: '#333' };
}

function corner(card, info, cls) {
  const el = document.createElement('div');
  el.className = `corner ${cls}`;
  el.innerHTML = `<span class="cr">${rankLabel(card.rank)}</span>` +
    `<span class="cs">${info.glyph}</span><span class="cl">${info.letter}</span>`;
  return el;
}

// cardEl(card, {mini, big, ghost, fixed}) -> element with a full card face.
export function cardEl(card, opts = {}) {
  const info = suitInfo(card.suit);
  const el = document.createElement('div');
  el.className = 'card' + (opts.mini ? ' mini' : '') + (opts.big ? ' big' : '') +
    (opts.ghost ? ' ghost' : '') + (opts.fixed ? ' fixed-card' : '');
  el.style.color = info.color;
  el.title = `${rankLabel(card.rank)} of ${info.name}`;
  el.appendChild(corner(card, info, 'tl'));
  if (opts.mini) {
    // Mini cards (rival board, hands, result/ledger grids): one big rank+suit
    // centred, no pip field — ranks stay readable at small sizes.
    const face = document.createElement('div');
    face.className = 'mini-face';
    face.innerHTML = `<span class="mini-rank">${rankLabel(card.rank)}</span>` +
      `<span class="mini-suit">${info.glyph}</span>`;
    el.appendChild(face);
    if (opts.fixed) {
      const badge = document.createElement('span');
      badge.className = 'anchor-badge';
      badge.textContent = 'ANCHOR';
      el.appendChild(badge);
    }
    return el;
  }
  el.appendChild(corner(card, info, 'br'));
  if (card.rank >= 2 && card.rank <= 10) {
    for (const p of pipPositions(card.rank)) {
      const pip = document.createElement('span');
      pip.className = 'pip' + (p.flip ? ' flip' : '');
      pip.style.left = `${p.x}%`;
      pip.style.top = `${p.y}%`;
      pip.textContent = info.glyph;
      el.appendChild(pip);
    }
  } else if (card.rank === 14) {
    const art = document.createElement('div');
    art.className = 'face-art';
    art.innerHTML = `<div class="ace-suit">${info.glyph}</div><div class="face-band">Ace</div>`;
    el.appendChild(art);
  } else {
    const art = document.createElement('div');
    art.className = 'face-art';
    art.innerHTML = `<div class="face-letter">${rankLabel(card.rank)}</div>` +
      `<div class="face-suit">${info.glyph}</div>` +
      `<div class="face-band">${FACE_BAND[card.rank] || ''}</div>`;
    el.appendChild(art);
  }
  if (opts.fixed) {
    const badge = document.createElement('span');
    badge.className = 'anchor-badge';
    badge.textContent = 'ANCHOR';
    el.appendChild(badge);
  }
  return el;
}

// Parse a saved card code like 'QS' or '10H' back into a Card (null if invalid).
export function parseCardCode(code) {
  if (!code || typeof code !== 'string' || code === 'X') return null;
  const suit = code.slice(-1);
  const rankPart = code.slice(0, -1);
  const map = { J: 11, Q: 12, K: 13, A: 14 };
  const rank = map[rankPart] || parseInt(rankPart, 10);
  if (!SUITS[suit] || !(rank >= 2 && rank <= 14)) return null;
  return { rank, suit };
}

export function cardCode(card) {
  return card ? `${rankLabel(card.rank)}${card.suit}` : null;
}
