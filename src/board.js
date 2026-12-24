function day() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function named(s, mine = false) {
  s = String(s || '').replace(/-+$/, '');
  if (!mine && s.toUpperCase() === 'YOU') return 'Guest';
  return s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : '';
}

export class Board {
  constructor(store = globalThis.localStorage) { this.store = store; }
  key() { return `event-horizon:${day()}`; }
  // Record that today's run brought down the seraph.
  win() {
    try { this.store.setItem(this.key() + ':won', '1'); } catch {}
  }
  // Check whether today's seraph has already been defeated.
  won() {
    try { return this.store.getItem(this.key() + ':won') === '1'; } catch { return false; }
  }
  top() {
    try {
      const list = JSON.parse(this.store.getItem(this.key()) || '[]');
      if (!Array.isArray(list)) return [];
      return list.filter(e => e && Number.isFinite(e.score) && typeof e.name === 'string').slice(0, 10);
    } catch { return []; }
  }
  rank(score) { return 1 + this.top().filter(e => e.score >= score).length; }
  add(name, score) {
    const e = { name: String(name).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3).padEnd(3, '-'), score: Math.round(score), id: Date.now() + Math.random() };
    const list = [...this.top(), e].sort((x, y) => y.score - x.score).slice(0, 10);
    try { this.store.setItem(this.key(), JSON.stringify(list)); } catch {}
    return e;
  }
}