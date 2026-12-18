// Result screen: VICTORY/DEFEAT, both final boards, best-lines breakdowns.
import { WIN_LINES, LOSS_LINES } from '../data/lines.js';
import { TIER_NAMES } from '../data/ranks.js';
import { LINES } from '../systems/board.js';
import { lineResult } from '../systems/scoring.js';
import { renderPlainBoard } from './board.js';
import { esc } from './hud.js';

function breakdownRows(board, contract, limit = 6) {
  const rows = LINES.map((line) => ({ line, result: lineResult(board, line, contract) }))
    .filter((r) => r.result.complete)
    .sort((a, b) => b.result.points - a.result.points);
  const shown = rows.slice(0, limit);
  const rest = rows.slice(limit).reduce((s, r) => s + r.result.points, 0);
  let html = shown.map((r) =>
    `<div class="bd-row"><span>${esc(r.line.label)} — ${esc(r.result.label)}</span><b>${r.result.points}</b></div>`).join('');
  if (rows.length > limit) {
    html += `<div class="bd-row"><span class="muted">…and ${rows.length - limit} more lines</span><b>${rest}</b></div>`;
  }
  return html || '<div class="bd-row"><span class="muted">No completed lines</span><b>0</b></div>';
}

// One side of the result: labelled final board beside its best lines.
function sidePanel(title, board, contract, score, cls) {
  const panel = document.createElement('div');
  panel.className = `panel breakdown result-side ${cls}`;
  const head = document.createElement('h3');
  head.innerHTML = `${esc(title)} <span class="side-score">${score}</span>`;
  panel.appendChild(head);
  const body = document.createElement('div');
  body.className = 'result-side-body';
  const boardHost = document.createElement('div');
  boardHost.className = 'result-board';
  renderPlainBoard(boardHost, board, { className: 'result-mini' });
  const lines = document.createElement('div');
  lines.className = 'result-lines';
  lines.innerHTML = `<div class="bd-head">Best lines</div>${breakdownRows(board, contract)}`;
  body.append(boardHost, lines);
  panel.appendChild(body);
  return panel;
}

// resultScreen(result, cb{onNext, onReplay, onMap})
// result: {won, state, stars, tier, newAchievements:[{name,glyph}], hasNext,
//          instant} — instant (shot scenes) renders the final state at once:
//          no star pop-in, no score count-up mid-animation capture.
export function resultScreen(result, cb = {}) {
  const { state, won } = result;
  const c = state.contract;
  const margin = Math.abs(state.score - state.rivalScore);
  const lines = won ? WIN_LINES : LOSS_LINES;
  const flavour = lines.length ? lines[Math.abs(state.score + state.rivalScore) % lines.length] : '';
  const instant = !!result.instant;

  const el = document.createElement('div');
  el.className = 'screen overlay-screen result-screen' + (instant ? ' instant' : '');
  el.style.justifyContent = 'flex-start';

  const banner = document.createElement('div');
  banner.className = 'result-banner';
  const starsHtml = [0, 1, 2].map((i) =>
    `<span class="result-star${i < (result.stars || 0) ? ' lit' : ' off'}" style="animation-delay:${0.25 + i * 0.28}s">★</span>`).join('');
  const tierName = result.tier > 0 ? TIER_NAMES[result.tier - 1] : null;
  banner.innerHTML = `
    <div class="result-word ${won ? 'win' : 'loss'}">${won ? 'VICTORY' : 'DEFEAT'}</div>
    <div class="result-stars">${starsHtml}</div>
    <div class="result-sub">${won
      ? `You out-kept ${esc(c.rivalName)} at ${esc(c.harbour)} by ${margin} points${tierName ? ` · ${esc(tierName)} tier reached` : ''}.`
      : `${esc(c.rivalName)} takes ${esc(c.harbour)} by ${margin} points. The ledger remembers — retry the crossing.`}
      <span class="result-flavour">“${esc(flavour)}”</span></div>
    ${won
      ? `<div class="harbour-stamp" aria-hidden="true"><span class="stamp-star">✦</span><span class="stamp-text">${esc(c.harbour)}</span><span class="stamp-sub">SEALED IN THE LEDGER</span></div>`
      : '<div class="dim-compass" aria-hidden="true">✦</div>'}`;
  el.appendChild(banner);

  const duel = document.createElement('div');
  duel.className = 'result-duel';
  duel.innerHTML = `
    <div class="side you"><div class="who">YOU</div><div class="num" data-count="${state.score}">${state.score}</div></div>
    <div class="dash">—</div>
    <div class="side rival"><div class="who">${esc(String(c.rivalName || 'RIVAL').toUpperCase())}</div><div class="num" data-count="${state.rivalScore}">${state.rivalScore}</div></div>`;
  el.appendChild(duel);

  const cols = document.createElement('div');
  cols.className = 'result-cols';
  cols.append(
    sidePanel('Your final board', state.board, c, state.score, 'you'),
    sidePanel(`${c.rivalName}'s final board`, state.rivalBoard, c, state.rivalScore, 'rival'),
  );
  el.appendChild(cols);

  if (result.newAchievements && result.newAchievements.length) {
    const ach = document.createElement('div');
    ach.className = 'new-ach';
    ach.textContent = 'New honours: ' + result.newAchievements
      .map((a) => `${a.glyph || '✦'} ${a.name}`).join(' · ');
    el.appendChild(ach);
  }

  const actions = document.createElement('div');
  actions.className = 'result-actions';
  const mk = (label, fn, primary) => {
    const b = document.createElement('button');
    b.className = 'btn' + (primary ? ' primary' : '');
    b.textContent = label;
    b.addEventListener('click', () => fn && fn());
    actions.appendChild(b);
  };
  if (won && result.hasNext) mk('Next Contract →', cb.onNext, true);
  mk(won ? 'Replay Contract' : 'Retry Contract', cb.onReplay, !won);
  mk('Contract Map', cb.onMap, false);
  el.appendChild(actions);

  if (!instant) {
    // Score count-up from zero; stars pop in via CSS. Shot scenes skip both.
    const nums = duel.querySelectorAll('[data-count]');
    const t0 = performance.now();
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / 950);
      const ease = 1 - (1 - k) * (1 - k);
      nums.forEach((n) => { n.textContent = Math.round(Number(n.dataset.count) * ease); });
      if (k < 1 && el.isConnected) requestAnimationFrame(tick);
      else nums.forEach((n) => { n.textContent = n.dataset.count; });
    };
    nums.forEach((n) => { n.textContent = '0'; });
    requestAnimationFrame(tick);
  }
  return el;
}
