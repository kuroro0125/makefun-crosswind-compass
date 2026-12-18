// How-to-play screen: rules list, hand score table, modifier explanations.
import { HOW_TO } from '../data/lines.js';
import { HAND_TABLE } from '../data/ranks.js';
import { MODIFIERS } from '../data/modifiers.js';
import { esc } from './hud.js';

// helpScreen(cb{onBack})
export function helpScreen(cb = {}) {
  const el = document.createElement('div');
  el.className = 'screen overlay-screen';
  const head = document.createElement('div');
  head.className = 'screen-head';
  head.innerHTML = '<h2>✦ HOW TO PLAY</h2><span class="muted">Twelve lines, one board, one rival.</span><div class="spacer"></div>';
  const back = document.createElement('button');
  back.className = 'btn';
  back.textContent = '← Back';
  back.addEventListener('click', () => cb.onBack && cb.onBack());
  head.appendChild(back);
  el.appendChild(head);

  const scroll = document.createElement('div');
  scroll.className = 'screen-scroll';
  const cols = document.createElement('div');
  cols.className = 'help-cols';

  const left = document.createElement('div');
  left.className = 'panel';
  left.innerHTML = '<h3>The duel</h3><ol class="how-list">' +
    HOW_TO.map((line) => `<li>${esc(line)}</li>`).join('') + '</ol>' +
    `<p class="muted" style="font-size:14px;line-height:1.5">Keys: arrow keys move the cursor,
     Enter places, D discards, U undoes, H opens this page, M mutes, Esc returns to the map.
     Suits always carry a shape, a letter and a colour — never colour alone.</p>`;
  cols.appendChild(left);

  const right = document.createElement('div');
  const tablePanel = document.createElement('div');
  tablePanel.className = 'panel';
  tablePanel.innerHTML = `<h3>Line scores (5-card lines)</h3>
    <table class="hand-table"><tr><th>Hand</th><th>Example</th><th style="text-align:right">Points</th></tr>${
    HAND_TABLE.map((r) => `<tr><td>${esc(r.label)}</td><td class="muted">${esc(r.example || '')}</td><td class="pts">${r.points}</td></tr>`).join('')
    }</table>
    <p class="muted" style="font-size:13px;margin-top:8px">Crosswind diagonals score half (rounded down) unless a Storm contract says otherwise.</p>`;
  right.appendChild(tablePanel);

  const modPanel = document.createElement('div');
  modPanel.className = 'panel';
  modPanel.style.marginTop = '14px';
  modPanel.innerHTML = '<h3>Harbour conditions</h3><div class="mod-list">' +
    MODIFIERS.filter((m) => m.id !== 'none').map((m) =>
      `<div class="mod-item"><span class="glyph">${esc(m.glyph)}</span><b>${esc(m.name)}</b> — ${esc(m.desc)}</div>`).join('') +
    '</div>';
  right.appendChild(modPanel);
  cols.appendChild(right);

  scroll.appendChild(cols);
  el.appendChild(scroll);
  return el;
}
