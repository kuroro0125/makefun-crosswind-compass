// Harbour ledger: hand tally bars, best boards, seed history, honours, ranks.
import { CONTRACTS, CONTRACT_BY_ID } from '../data/contracts.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { RANKS, HAND_TABLE } from '../data/ranks.js';
import { LEDGER_NOTES } from '../data/harbours.js';
import { cardEl, parseCardCode } from './cardface.js';
import { rankTitle } from './screens-title.js';
import { esc } from './hud.js';

const CATEGORY_ORDER = ['royal', 'straightflush', 'quads', 'fullhouse', 'flush',
  'straight', 'trips', 'twopair', 'pair', 'high'];
const CATEGORY_LABEL = {
  royal: 'Royal flush', straightflush: 'Straight flush', quads: 'Four of a kind',
  fullhouse: 'Full house', flush: 'Flush', straight: 'Straight', trips: 'Three of a kind',
  twopair: 'Two pair', pair: 'Pair', high: 'High card',
};

// ledgerScreen(save, cb{onBack})
export function ledgerScreen(save, cb = {}) {
  const el = document.createElement('div');
  el.className = 'screen overlay-screen';
  const head = document.createElement('div');
  head.className = 'screen-head';
  head.innerHTML = `<h2>✦ HARBOUR LEDGER</h2><span class="muted">${esc(rankTitle(save))} · ${save.wins || 0} wins · ${save.losses || 0} losses</span><div class="spacer"></div>`;
  const back = document.createElement('button');
  back.className = 'btn';
  back.textContent = '← Title';
  back.addEventListener('click', () => cb.onBack && cb.onBack());
  head.appendChild(back);
  el.appendChild(head);

  const scroll = document.createElement('div');
  scroll.className = 'screen-scroll';
  const ledger = save.ledger || {};
  const tally = ledger.handTally || {};
  const labelFor = (cat) => {
    const row = HAND_TABLE.find((r) => r.category === cat);
    return row ? row.label : (CATEGORY_LABEL[cat] || cat);
  };
  const maxTally = Math.max(1, ...CATEGORY_ORDER.map((c) => tally[c] || 0));
  const totalLines = CATEGORY_ORDER.reduce((s, c) => s + (tally[c] || 0), 0);

  const grid = document.createElement('div');
  grid.className = 'ledger-grid';

  const tallyPanel = document.createElement('div');
  tallyPanel.className = 'panel';
  tallyPanel.innerHTML = `<h3>Lines scored · ${totalLines} total</h3>` +
    CATEGORY_ORDER.map((cat) => `
      <div class="tally-row"><span>${esc(labelFor(cat))}</span>
        <span class="tally-bar"><span class="tally-fill" style="display:block;width:${Math.round(((tally[cat] || 0) / maxTally) * 100)}%"></span></span>
        <span class="tally-count">${tally[cat] || 0}</span></div>`).join('');
  grid.appendChild(tallyPanel);

  const bestPanel = document.createElement('div');
  bestPanel.className = 'panel best-board-box';
  bestPanel.innerHTML = '<h3>Best boards</h3>';
  const bestBoards = ledger.bestBoards || {};
  const clearedIds = CONTRACTS.filter((c) => bestBoards[c.id]).map((c) => c.id);
  const boardHost = document.createElement('div');
  const noteEl = document.createElement('div');
  noteEl.className = 'muted';
  noteEl.style.cssText = 'margin-top:6px;font-style:italic;font-size:12.5px';
  const drawBest = (contractId) => {
    boardHost.innerHTML = '';
    const entry = bestBoards[contractId];
    const contract = CONTRACT_BY_ID[contractId];
    if (!entry) {
      boardHost.innerHTML = '<p class="muted">No cleared board yet — win a contract to ink one here.</p>';
      noteEl.textContent = '';
      return;
    }
    const mini = document.createElement('div');
    mini.className = 'ledger-mini';
    for (let i = 0; i < 25; i++) {
      const code = entry.board ? entry.board[i] : null;
      const cell = document.createElement('div');
      cell.className = 'cell';
      if (code === 'X') {
        cell.classList.add('blocked');
        cell.innerHTML = '<span class="reef-glyph" style="font-size:16px">≋</span>';
      } else {
        const card = parseCardCode(code);
        if (card) cell.appendChild(cardEl(card, { mini: true }));
        else cell.innerHTML = '<span class="cell-star">·</span>';
      }
      mini.appendChild(cell);
    }
    boardHost.appendChild(mini);
    const note = LEDGER_NOTES[contractId] || '';
    noteEl.textContent = `${contract ? contract.harbour : contractId} — best ${entry.score}${note ? ` · ${note}` : ''}`;
  };
  if (clearedIds.length) {
    const select = document.createElement('div');
    select.className = 'best-select';
    clearedIds.forEach((id, i) => {
      const c = CONTRACT_BY_ID[id];
      const b = document.createElement('button');
      b.className = 'btn small' + (i === 0 ? ' active' : '');
      b.textContent = c ? `${c.n}. ${c.harbour}` : id;
      b.addEventListener('click', () => {
        select.querySelectorAll('.btn').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        drawBest(id);
      });
      select.appendChild(b);
    });
    bestPanel.appendChild(select);
    drawBest(clearedIds[0]);
  } else {
    drawBest(null);
  }
  bestPanel.append(boardHost, noteEl);
  grid.appendChild(bestPanel);
  scroll.appendChild(grid);

  const achPanel = document.createElement('div');
  achPanel.className = 'panel';
  achPanel.style.marginTop = '10px';
  const earned = new Set(save.achievements || []);
  achPanel.innerHTML = `<h3>Honours · ${earned.size}/${ACHIEVEMENTS.length}</h3>`;
  const achGrid = document.createElement('div');
  achGrid.className = 'ach-grid';
  for (const a of ACHIEVEMENTS) {
    const has = earned.has(a.id);
    const d = document.createElement('div');
    d.className = `ach ${has ? 'earned' : 'locked'}`;
    d.innerHTML = `<span class="ach-glyph">${esc(a.glyph || '✦')}</span>` +
      `<span class="ach-name">${esc(a.name)}</span>` +
      (has ? '<span class="ach-check" title="Earned">✓</span>' : '') +
      `<div class="ach-desc">${esc(a.desc)}</div>`;
    achGrid.appendChild(d);
  }
  achPanel.appendChild(achGrid);
  scroll.appendChild(achPanel);

  const bottom = document.createElement('div');
  bottom.className = 'ledger-grid';
  bottom.style.marginTop = '10px';
  const rankPanel = document.createElement('div');
  rankPanel.className = 'panel';
  const current = rankTitle(save);
  rankPanel.innerHTML = '<h3>Keeper rank ladder</h3><div class="rank-ladder">' +
    RANKS.map((r) => `<div class="rank-row${r.title === current ? ' current' : ''}">
      <span>${esc(r.title)}</span><span>${r.minWins} wins</span></div>`).join('') + '</div>';
  bottom.appendChild(rankPanel);

  const seedPanel = document.createElement('div');
  seedPanel.className = 'panel';
  const seeds = (ledger.seeds || []).slice(-10).reverse();
  seedPanel.innerHTML = '<h3>Recent crossings</h3><div class="seed-list">' +
    (seeds.length ? seeds.map((s) => {
      const c = CONTRACT_BY_ID[s.contractId];
      const where = c ? c.harbour : (s.contractId || 'open water');
      const won = s.result === 'win' || s.result === 'won';
      return `<div><span class="${won ? 'win' : 'loss'}">${won ? 'WON' : 'LOST'}</span>
        ${esc(where)} · ${s.score} pts <span class="muted">seed ${esc(s.seed)}</span></div>`;
    }).join('') : '<div class="muted">No crossings logged yet.</div>') + '</div>';
  bottom.appendChild(seedPanel);
  scroll.appendChild(bottom);

  el.appendChild(scroll);
  return el;
}
