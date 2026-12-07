// Persistence: the household's own account storage (artifact db) when available, this device's storage as a cache and fallback.
const KEY = 'fmn:v1';
const DOC = 'households/main';

export function defaultState() {
  const now = Date.now();
  const p = (id, name, color, starting, opinions = {}) => ({ id, name, color, starting, opinions, hides: {}, limits: { movie: null, tv: null }, createdAt: now });
  return {
    version: 1,
    updatedAt: 0,
    household: {
      region: 'US',
      services: ['netflix', 'prime', 'disney', 'hulu', 'max', 'apple', 'peacock', 'paramount'],
      addons: [],
      rentals: { enabled: false, ceiling: 3.99 },
      servicesConfirmed: false,
    },
    // Starting preferences and the three test movies come from Rick's PRD.
    profiles: [
      p('rick', 'Rick', 0, { genres: ['scifi'], examples: ['the-martian'], note: 'Science fiction, like The Martian.' }, {
        'hunger-games': { rating: 3, seen: true }, et: { willing: 'first', seen: true }, 'romancing-the-stone': { rating: 3, seen: true },
      }),
      p('wife', 'Wife', 1, { genres: ['romance', 'comedy'], examples: ['sleepless-in-seattle'], note: 'Romantic comedies, like Sleepless in Seattle.' }, {
        'hunger-games': { rating: 3, seen: true }, et: { willing: 'yes', seen: true }, 'romancing-the-stone': { rating: 3, seen: true },
      }),
      p('daughter', 'Daughter', 2, { genres: ['adventure', 'fantasy'], tags: ['ya'], examples: ['hp1'], note: 'Young-adult adventure, like Harry Potter.' }, {
        'hunger-games': { rating: 3, seen: true }, et: { willing: 'pass', reason: 'old' }, 'romancing-the-stone': { rating: 3, seen: true },
      }),
      p('son', 'Son', 3, { genres: ['superhero'], franchises: ['mcu'], note: 'Marvel movies. Ask which ones.' }, {
        'hunger-games': { rating: 3, seen: true }, et: { willing: 'pass', reason: 'old' }, 'romancing-the-stone': { rating: 1, seen: true },
      }),
    ],
    sessions: [],
    currentSessionId: null,
    setupLog: [],
  };
}

export function createStore(onRemote) {
  let state = null, db = null, mode = 'device', writing = false, pending = false, timer = null;
  try { const raw = localStorage.getItem(KEY); if (raw) state = JSON.parse(raw); } catch { /* storage unavailable */ }
  if (!state || state.version !== 1) state = defaultState();

  async function connect() {
    if (!window.claude?.use) return;
    try {
      db = await window.claude.use('db');
      if (!db) return;
      const snap = await Promise.race([db.doc(DOC).get(), new Promise((_, r) => setTimeout(() => r(new Error('timeout')), 10000))]);
      mode = 'account';
      const remote = snap && (snap.data ? (typeof snap.data === 'function' ? snap.data() : snap.data) : snap);
      if (remote && remote.version === 1 && (remote.updatedAt || 0) > (state.updatedAt || 0)) {
        state = remote; cache(); onRemote(state, mode);
      } else {
        onRemote(state, mode);
        if (state.updatedAt) flush();
      }
    } catch { db = null; mode = 'device'; onRemote(state, mode); }
  }
  function cache() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ } }
  async function flush() {
    if (!db) return;
    if (writing) { pending = true; return; }
    writing = true;
    try { await db.doc(DOC).set(JSON.parse(JSON.stringify(state))); } catch { /* keep the device copy */ }
    writing = false;
    if (pending) { pending = false; flush(); }
  }
  function save() {
    state.updatedAt = Date.now();
    cache();
    clearTimeout(timer);
    timer = setTimeout(flush, 500);
  }
  function replace(next) { state = next; save(); }
  setTimeout(connect, 0);
  return { get: () => state, save, replace, mode: () => mode };
}

// UI position survives leaving for a trailer and coming back.
export const ui = {
  load() { try { return JSON.parse(sessionStorage.getItem('fmn:ui') || localStorage.getItem('fmn:ui') || 'null'); } catch { return null; } },
  save(u) { const s = JSON.stringify(u); try { sessionStorage.setItem('fmn:ui', s); localStorage.setItem('fmn:ui', s); } catch { /* ignore */ } },
};
