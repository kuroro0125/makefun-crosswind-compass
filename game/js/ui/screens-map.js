// Contract map: 4 chapters of 4 harbour contracts, plus daily and free cards.
import { CONTRACTS } from '../data/contracts.js';
import { CHAPTERS } from '../data/harbours.js';
import { modifierOf, esc } from './hud.js';

function starsText(n) {
  return '★★★'.slice(0, n || 0) + '☆☆☆'.slice(0, 3 - (n || 0));
}

// contractMap(save, cb{onPick(contract), onDaily, onFree, onBack})
export function contractMap(save, cb = {}) {
  const el = document.createElement('div');
  el.className = 'screen overlay-screen';
  const head = document.createElement('div');
  head.className = 'screen-head';
  head.innerHTML = `<h2>✦ CONTRACT MAP</h2><span class="muted">Beat the rival harbourmaster's score to clear each contract.</span><div class="spacer"></div>`;
  const back = document.createElement('button');
  back.className = 'btn';
  back.textContent = '← Title';
  back.addEventListener('click', () => cb.onBack && cb.onBack());
  head.appendChild(back);
  el.appendChild(head);

  const scroll = document.createElement('div');
  scroll.className = 'screen-scroll';
  const unlocked = save.unlocked || 1;
  const byN = new Map(CONTRACTS.map((c) => [c.n, c]));

  for (const chapter of CHAPTERS) {
    const row = document.createElement('div');
    row.className = 'chapter-row';
    row.innerHTML = `<div class="chapter-head"><h3>Chapter ${chapter.n} — ${esc(chapter.name)}</h3><span>${esc(chapter.sub || '')}</span></div>`;
    const grid = document.createElement('div');
    grid.className = 'contract-grid';
    for (const n of chapter.contractNs) {
      const c = byN.get(n);
      if (!c) continue;
      const mod = modifierOf(c);
      const locked = c.n > unlocked;
      const stars = (save.stars || {})[c.id] || 0;
      const best = (save.best || {})[c.id];
      const card = document.createElement('button');
      card.className = 'contract-card';
      card.disabled = locked;
      card.innerHTML = `
        <div class="cc-top"><span class="cc-num">CONTRACT ${c.n}</span>
          <span class="cc-stars">${locked ? '🔒' : starsText(stars)}</span></div>
        <div class="cc-harbour">${esc(c.harbour)}</div>
        <div class="cc-title">${esc(c.title)}</div>
        <div class="cc-mod">${esc(mod.glyph)} ${esc(mod.name)}${c.windSuit ? ` · wind ${esc(c.windSuit)}` : ''}</div>
        <div class="cc-rival">vs ${esc(c.rivalName)} · discards ${c.discards}</div>
        <div class="cc-foot"><span>tiers ${(c.tiers || []).join(' / ')}</span>
          <span>${best != null ? `best <b>${best}</b>` : locked ? 'locked' : 'not cleared'}</span></div>`;
      card.title = c.brief || '';
      card.addEventListener('click', () => cb.onPick && cb.onPick(c));
      grid.appendChild(card);
    }
    row.appendChild(grid);
    scroll.appendChild(row);
  }

  const special = document.createElement('div');
  special.className = 'chapter-row';
  special.innerHTML = '<div class="chapter-head"><h3>Open Water</h3><span>outside the campaign</span></div>';
  const sGrid = document.createElement('div');
  sGrid.className = 'contract-grid';
  const dailyDone = save.dailyDone ? 'crossed today ✓' : 'not yet crossed today';
  const specials = [
    ['Daily Crossing', 'Today\'s seeded duel', `best ${save.dailyBest || 0} · ${dailyDone}`, cb.onDaily],
    ['Free Sail', 'A fresh random harbour', `${save.freeWins || 0} free wins`, cb.onFree],
  ];
  for (const [name, sub, foot, fn] of specials) {
    const card = document.createElement('button');
    card.className = 'contract-card special';
    card.innerHTML = `
      <div class="cc-top"><span class="cc-num">OPEN WATER</span><span class="cc-stars">✦</span></div>
      <div class="cc-harbour">${esc(name)}</div>
      <div class="cc-title">${esc(sub)}</div>
      <div class="cc-foot"><span>${esc(foot)}</span><span>play →</span></div>`;
    card.addEventListener('click', () => fn && fn());
    sGrid.appendChild(card);
  }
  special.appendChild(sGrid);
  scroll.appendChild(special);
  el.appendChild(scroll);
  return el;
}
