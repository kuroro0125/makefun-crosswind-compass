// HUD renderers: top bar, duel bar, rival panel, right control panel.
import { MODIFIER_BY_ID } from '../data/modifiers.js';
import { TIER_NAMES } from '../data/ranks.js';
import { LINES, isPlayable, placedCount } from '../systems/board.js';
import { lineResult, tierFor } from '../systems/scoring.js';
import { placementGain } from '../systems/potential.js';
import { currentCard, nextCard, rivalHand } from '../systems/game.js';
import { cardEl } from './cardface.js';
import { renderRivalBoard, boardWith } from './board.js';

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

export function modifierOf(contract) {
  return MODIFIER_BY_ID[contract.modifier] || { id: contract.modifier, name: contract.modifier, glyph: '✦', desc: '' };
}

function initials(name) {
  const parts = String(name || '?').replace(/[^A-Za-z ]/g, '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
}

// renderTopBar(el, state, ui{muted, onMap, onHelp, onMute})
export function renderTopBar(el, state, ui = {}) {
  const c = state.contract;
  const mod = modifierOf(c);
  el.innerHTML = `
    <div class="brand">✦ CROSSWIND COMPASS</div>
    <div class="contract-line">Contract ${c.n} · <b>${esc(c.harbour)}</b> — ${esc(c.title)}
      <span class="muted">· ${esc(mod.glyph)} ${esc(mod.name)}</span></div>
    <div class="spacer"></div>`;
  const mk = (label, fn, title) => {
    const b = document.createElement('button');
    b.className = 'btn small';
    b.textContent = label;
    if (title) b.title = title;
    b.addEventListener('click', () => fn && fn());
    el.appendChild(b);
    return b;
  };
  mk(ui.muted ? '🔇 Sound off' : '🔊 Sound on', ui.onMute, 'M');
  mk('? How to play', ui.onHelp, 'H');
  mk('Contract map', ui.onMap, 'Esc');
}

// renderDuelBar(el, state, ui{displayScore, displayRivalScore})
export function renderDuelBar(el, state, ui = {}) {
  const you = ui.displayScore != null ? ui.displayScore : state.score;
  const rival = ui.displayRivalScore != null ? ui.displayRivalScore : state.rivalScore;
  const margin = state.score - state.rivalScore;
  const tug = Math.max(4, Math.min(96, 50 + margin * 0.55));
  const marginText = margin > 0 ? `You lead by ${margin}` :
    margin < 0 ? `Rival leads by ${-margin}` : 'Dead level';
  const tiersReached = tierFor(state.score, state.contract);
  const tierPips = [0, 1, 2, 3].map((i) =>
    `<span class="pip-dot${i < tiersReached ? ' reached' : ''}" title="${esc(TIER_NAMES[i] || '')} tier"></span>`).join('');
  el.innerHTML = `
    <div class="duel-side"><span class="duel-who you">YOU</span>
      <span class="duel-score" data-score-you>${you}</span>
      <span class="pips tier-pips">${tierPips}</span></div>
    <div class="duel-mid"><div class="duel-vs">SCORE DUEL</div>
      <div class="tug-track"><div class="tug-marker" style="left:${tug}%"></div></div>
      <div class="duel-margin">${marginText} · placed ${placedCount(state.board)}/25</div></div>
    <div class="duel-side right"><span class="duel-score" data-score-rival>${rival}</span>
      <span class="duel-who rival">RIVAL</span></div>`;
}

// renderRivalPanel(el, state, ui{justPlacedRival})
export function renderRivalPanel(el, state, ui = {}) {
  const c = state.contract;
  el.innerHTML = '';
  const head = document.createElement('div');
  head.className = 'panel';
  head.innerHTML = `
    <h3>Rival Harbourmaster</h3>
    <div class="rival-head">
      <div class="medallion">${esc(initials(c.rivalName))}</div>
      <div>
        <div class="rival-name">${esc(c.rivalName)}</div>
        <div class="rival-harbour">${esc(c.harbour)} · skill ${Math.round((c.rivalSkill || 0) * 100)}%</div>
        <div class="rival-score-line"><span class="num" data-score-rival>${state.rivalScore}</span>
          <span class="muted">rival score</span></div>
      </div>
    </div>`;
  el.appendChild(head);

  const handPanel = document.createElement('div');
  handPanel.className = 'panel';
  handPanel.innerHTML = '<h3>Rival Hand — next cards face-up</h3>';
  const handRow = document.createElement('div');
  handRow.className = 'hand-row';
  handRow.style.marginBottom = '18px';
  const hand = rivalHand(state) || [];
  const tags = ['NEXT', 'THEN', 'THEN'];
  for (let i = 0; i < 3; i++) {
    const slot = document.createElement('div');
    slot.className = 'hand-slot' + (hand[i] ? '' : ' empty');
    if (hand[i]) slot.appendChild(cardEl(hand[i], { mini: true }));
    else slot.textContent = '—';
    const tag = document.createElement('span');
    tag.className = 'slot-tag';
    tag.textContent = tags[i];
    slot.appendChild(tag);
    handRow.appendChild(slot);
  }
  handPanel.appendChild(handRow);
  const discardRow = document.createElement('div');
  discardRow.className = 'stat-row';
  const rDisc = state.rivalDiscardsLeft != null ? state.rivalDiscardsLeft : 0;
  discardRow.innerHTML = `<span class="k">Rival discards left</span><span class="pips">${
    [0, 1, 2].map((i) => `<span class="pip-dot${i < rDisc ? '' : ' spent'}"></span>`).join('')}</span>`;
  handPanel.appendChild(discardRow);
  el.appendChild(handPanel);

  const boardPanel = document.createElement('div');
  boardPanel.className = 'panel';
  boardPanel.innerHTML = '<h3>Rival Board</h3>';
  const boardHost = document.createElement('div');
  renderRivalBoard(boardHost, state, { justPlaced: ui.justPlacedRival });
  boardPanel.appendChild(boardHost);
  el.appendChild(boardPanel);
}

// Per-line before/after preview rows for placing `card` at idx.
export function previewRows(state, idx, card) {
  if (idx == null || !card || !isPlayable(state.board, idx)) return null;
  const after = boardWith(state.board, idx, card);
  const rows = [];
  for (const line of LINES) {
    if (!line.cells.includes(idx)) continue;
    const before = lineResult(state.board, line, state.contract);
    const next = lineResult(after, line, state.contract);
    const delta = (next.complete ? next.points : 0) - (before.complete ? before.points : 0);
    rows.push({ line, before, after: next, delta });
  }
  let gain = null;
  try { gain = placementGain(state.board, idx, card, state.contract); } catch (e) { gain = null; }
  return { rows, gain };
}

// renderRightPanel(el, state, ui{hoverIdx, log[], onDiscard, onUndo, canUndo})
export function renderRightPanel(el, state, ui = {}) {
  const c = state.contract;
  const mod = modifierOf(c);
  const cur = currentCard(state);
  const nxt = nextCard(state);
  const shoeLeft = Math.max(0, (state.shoe ? state.shoe.length : 0) - (state.shoeIdx || 0));
  el.innerHTML = '';

  const then = state.shoe && state.shoeIdx != null
    ? state.shoe[state.shoeIdx + 2] || null : null;
  const cardPanel = document.createElement('div');
  cardPanel.className = 'panel';
  cardPanel.innerHTML = '<h3>Your Hand</h3>';
  const row = document.createElement('div');
  row.className = 'your-card-row';
  const yourBox = document.createElement('div');
  yourBox.className = 'your-card-box';
  yourBox.innerHTML = '<div class="your-card-tag">NOW</div>';
  if (cur) yourBox.appendChild(cardEl(cur, { big: true }));
  else yourBox.innerHTML += '<div class="muted" style="width:92px;height:124px;display:flex;align-items:center;justify-content:center">Board full</div>';
  row.appendChild(yourBox);

  const side = document.createElement('div');
  side.style.flex = '1';
  // Queue of the next two cards, mirroring the rival hand presentation.
  const queue = document.createElement('div');
  queue.className = 'hand-queue';
  [[nxt, 'NEXT'], [then, 'THEN']].forEach(([card, tag]) => {
    const slot = document.createElement('div');
    slot.className = 'queue-slot' + (card ? '' : ' empty');
    if (card) slot.appendChild(cardEl(card, { mini: true }));
    else slot.innerHTML = '<span class="muted">—</span>';
    const tagEl = document.createElement('span');
    tagEl.className = 'slot-tag';
    tagEl.textContent = tag;
    slot.appendChild(tagEl);
    queue.appendChild(slot);
  });
  side.appendChild(queue);
  const stats = document.createElement('div');
  stats.className = 'shoe-stats';
  stats.innerHTML = `
    <div class="stat-row"><span class="k">Shoe left</span><span class="big-num">${shoeLeft}</span></div>
    <div class="stat-row"><span class="k">Discards</span><span class="pips">${
      [0, 1, 2].map((i) => `<span class="pip-dot${i < state.discardsLeft ? '' : ' spent'}"></span>`).join('')}</span></div>
    <div class="stat-row"><span class="k">Moves</span><span>${state.moves || 0}</span></div>`;
  side.appendChild(stats);
  row.appendChild(side);
  cardPanel.appendChild(row);

  const actions = document.createElement('div');
  actions.className = 'action-row';
  actions.style.marginTop = '10px';
  const discardBtn = document.createElement('button');
  discardBtn.className = 'btn';
  discardBtn.textContent = `Discard (${state.discardsLeft} left)`;
  discardBtn.disabled = !(cur && state.discardsLeft > 0 && state.phase === 'playing');
  discardBtn.title = 'D';
  discardBtn.addEventListener('click', () => ui.onDiscard && ui.onDiscard());
  const undoBtn = document.createElement('button');
  undoBtn.className = 'btn';
  undoBtn.textContent = 'Undo';
  undoBtn.disabled = !ui.canUndo;
  undoBtn.title = 'U';
  undoBtn.addEventListener('click', () => ui.onUndo && ui.onUndo());
  actions.append(discardBtn, undoBtn);
  cardPanel.appendChild(actions);
  el.appendChild(cardPanel);

  const previewPanel = document.createElement('div');
  previewPanel.className = 'panel preview-box';
  const preview = previewRows(state, ui.hoverIdx, cur);
  if (preview) {
    const coord = `${'ABCDE'[ui.hoverIdx % 5]}${Math.floor(ui.hoverIdx / 5) + 1}`;
    let verdict = '';
    if (preview.gain != null) {
      const g = Math.round(preview.gain * 10) / 10;
      const word = g >= 10 ? 'strong' : g >= 4 ? 'good' : g >= 1 ? 'fair'
        : g >= -2 ? 'weak' : 'poor';
      const cls = g >= 1 ? 'move-good' : g < 0 ? 'move-bad' : 'move-ok';
      verdict = `<div class="preview-verdict ${cls}">This move: ${word} (${g >= 0 ? '+' : ''}${g})</div>`;
    }
    let html = `<div class="preview-head">PREVIEW · CELL ${coord}</div>${verdict}`;
    for (const r of preview.rows) {
      html += `<div class="preview-line">${esc(r.line.label)}: ${esc(r.before.label)} → <b>${esc(r.after.label)}</b>${
        r.delta !== 0 ? `<span class="delta${r.delta < 0 ? ' neg' : ''}">${r.delta > 0 ? '+' : ''}${r.delta} pts</span>` : ''}</div>`;
    }
    previewPanel.innerHTML = html;
  } else {
    previewPanel.innerHTML = `<div class="preview-head">PLACEMENT PREVIEW</div>
      <div class="preview-empty">Hover an open cell — or tap it once — to preview how each of its lines changes. Tap the same cell again to place. Rows, columns and both crosswind diagonals all count.</div>`;
  }
  el.appendChild(previewPanel);

  const tierPanel = document.createElement('div');
  tierPanel.className = 'panel';
  const reached = tierFor(state.score, c);
  tierPanel.innerHTML = `<h3>Contract tiers · your score ${state.score}</h3>
    <div class="tier-list">${(c.tiers || []).map((t, i) =>
      `<div class="tier-row${i < reached ? ' reached' : ''}"><span>${i < reached ? '◆' : '◇'} ${esc(TIER_NAMES[i] || `Tier ${i + 1}`)}</span><span>${t}</span></div>`).join('')}</div>
    <div class="modifier-strip" style="margin-top:8px"><b>${esc(mod.glyph)} ${esc(mod.name)}:</b> ${esc(mod.desc)}</div>`;
  el.appendChild(tierPanel);

  const logPanel = document.createElement('div');
  logPanel.className = 'panel';
  const log = (ui.log || []).slice(0, 3);
  logPanel.innerHTML = `<h3>Ledger notes</h3><div class="log-box">${
    log.length ? log.map((m) => `<div class="${m.kind === 'rival' ? 'log-rival' : ''}">${esc(m.text)}</div>`).join('')
      : '<div class="muted">Place your first card to open the ledger.</div>'}</div>`;
  el.appendChild(logPanel);
}

export { esc };
