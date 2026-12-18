// Floating score text, compass sparkles, and the toast queue.
let toastHost = null;

export function initEffects(stage) {
  toastHost = document.createElement('div');
  toastHost.id = 'toasts';
  stage.appendChild(toastHost);
  return toastHost;
}

export function toast(message, kind = '') {
  if (!toastHost) return;
  const el = document.createElement('div');
  el.className = `toast ${kind}`.trim();
  el.textContent = message;
  toastHost.appendChild(el);
  while (toastHost.children.length > 3) toastHost.firstChild.remove();
  setTimeout(() => {
    el.style.transition = 'opacity .4s';
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 420);
  }, 2600);
}

// Floating "+12" over a board cell element.
export function floatScore(cellEl, text, kind = '') {
  if (!cellEl) return;
  const el = document.createElement('div');
  el.className = `float-score ${kind}`.trim();
  el.textContent = text;
  cellEl.appendChild(el);
  setTimeout(() => el.remove(), 1250);
}

// A small burst of compass sparkles from a cell's centre.
export function sparkleBurst(cellEl, count = 8) {
  if (!cellEl) return;
  for (let i = 0; i < count; i++) {
    const s = document.createElement('span');
    s.className = 'sparkle';
    s.textContent = '✦';
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const dist = 34 + Math.random() * 30;
    s.style.left = '50%';
    s.style.top = '50%';
    s.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    s.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
    cellEl.appendChild(s);
    setTimeout(() => s.remove(), 850);
  }
}
