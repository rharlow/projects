// Family Movie Night: recommendation engine.
// Pure functions only, so the same file runs in the browser and in Node tests.

export const STOPS = [
  { v: 1, label: 'Meh', fit: 1.5 },
  { v: 2, label: 'Okay', fit: 2.75 },
  { v: 3, label: 'Liked it', fit: 3.75 },
  { v: 4, label: 'Really liked it', fit: 4.4 },
  { v: 5, label: 'Loved it', fit: 5 },
];

// Willingness to watch tonight is kept apart from enjoyment ratings.
export const WILLING = {
  first: { label: 'Would pick it first', fit: 5 },
  yes: { label: 'Happy to watch it', fit: 3.75 },
  pass: { label: 'Would pass', fit: 1.5 },
};

export const PASS_REASONS = [
  { id: 'old', label: "It's old" },
  { id: 'not-my-thing', label: 'Not my thing' },
  { id: 'seen-too-much', label: 'Seen it too much' },
  { id: 'other', label: 'Something else' },
];

export const MOODS = [
  { id: 'funny', label: 'Funny', genres: ['comedy'] },
  { id: 'suspense', label: 'Suspenseful', genres: ['thriller', 'mystery'] },
  { id: 'adventure', label: 'Adventure', genres: ['adventure', 'action', 'fantasy'] },
  { id: 'drama', label: 'Drama', genres: ['drama'] },
  { id: 'romance', label: 'Romance', genres: ['romance'] },
  { id: 'scifi', label: 'Sci-fi', genres: ['scifi', 'superhero'] },
  { id: 'family', label: 'Family', genres: ['family', 'animation'] },
];

export const GENRES = {
  scifi: ['sci-fi', 'sci-fi'], comedy: ['comedy', 'comedies'], romance: ['romance', 'romances'],
  adventure: ['adventure', 'adventures'], action: ['action movie', 'action movies'], drama: ['drama', 'dramas'],
  family: ['family movie', 'family movies'], animation: ['animated movie', 'animated movies'],
  fantasy: ['fantasy', 'fantasy'], mystery: ['mystery', 'mysteries'], thriller: ['thriller', 'thrillers'],
  superhero: ['superhero movie', 'superhero movies'], musical: ['musical', 'musicals'],
  sports: ['sports story', 'sports stories'], reality: ['competition show', 'cozy competition shows'],
};
const MODIFIERS = { light: 'light', witty: 'witty', cozy: 'cozy', heartfelt: 'heartfelt', tense: 'tense', epic: 'epic', cerebral: 'thoughtful' };
const THEMES = {
  ya: 'young-adult adventures', space: 'space stories', 'true-story': 'true stories', whodunit: 'whodunits',
  'time-travel': 'time-travel stories', 'time-loop': 'time-loop stories', survival: 'survival stories', holiday: 'holiday movies',
  heist: 'heists', dystopia: 'dystopian stories', magic: 'magic and wizards', nostalgic: 'classics',
  'treasure-hunt': 'treasure hunts', 'problem-solving': 'smart problem-solving', desert: 'desert epics', 'first-contact': 'first-contact stories',
};
export const FRANCHISES = {
  mcu: 'Marvel movies', 'harry-potter': 'Harry Potter', 'hunger-games': 'The Hunger Games', 'knives-out': 'Knives Out',
  'star-wars': 'Star Wars', dune: 'Dune', 'spider-verse': 'Spider-Verse', jurassic: 'Jurassic Park',
};

export const SERVICES = [
  { id: 'netflix', name: 'Netflix', url: 'https://www.netflix.com' },
  { id: 'prime', name: 'Prime Video', url: 'https://www.amazon.com/primevideo' },
  { id: 'disney', name: 'Disney+', url: 'https://www.disneyplus.com' },
  { id: 'hulu', name: 'Hulu', url: 'https://www.hulu.com' },
  { id: 'max', name: 'HBO Max', url: 'https://www.max.com' },
  { id: 'apple', name: 'Apple TV', url: 'https://tv.apple.com' },
  { id: 'peacock', name: 'Peacock', url: 'https://www.peacocktv.com' },
  { id: 'paramount', name: 'Paramount+', url: 'https://www.paramountplus.com' },
];
export const ADDONS = [
  { id: 'starz', name: 'Starz (add-on)' },
  { id: 'mgm', name: 'MGM+ (add-on)' },
  { id: 'amc', name: 'AMC+ (add-on)' },
];
export const serviceName = id => (SERVICES.find(s => s.id === id) || ADDONS.find(s => s.id === id) || { name: id }).name;

const MOVIE_CERTS = ['G', 'PG', 'PG-13', 'R', 'NC-17'];
const TV_CERTS = ['TV-Y', 'TV-Y7', 'TV-G', 'TV-PG', 'TV-14', 'TV-MA'];
export const LIMIT_OPTIONS = { movie: MOVIE_CERTS.slice(0, 4), tv: TV_CERTS.slice(1, 6) };

const CONF_WEIGHT = { explicit: 1, strong: 0.85, weak: 0.5, unknown: 0 };
const FEATURE_WEIGHT = { g: 1, t: 0.7, f: 1.2 };
const stopFor = v => STOPS.find(s => s.v === v);

export function features(t) {
  const out = t.genres.map(g => 'g:' + g).concat((t.tags || []).map(x => 't:' + x));
  if (t.franchise) out.push('f:' + t.franchise);
  return out;
}

export const hasSeen = (p, id) => { const o = p.opinions?.[id]; return !!o && (o.seen === true || o.rating != null); };

export function explicitFit(op) {
  if (!op) return null;
  if (op.willing && WILLING[op.willing]) return { fit: WILLING[op.willing].fit, kind: 'willing', value: op.willing };
  if (op.rating != null) return { fit: stopFor(op.rating).fit, kind: 'rating', value: op.rating };
  return null;
}

// Taste model from enjoyment ratings only. Willingness and "haven't seen it" teach nothing here.
export function tasteModel(profile, byId) {
  const m = {};
  const add = (f, delta, src) => {
    const e = (m[f] ||= { sum: 0, n: 0, rated: [], stated: false });
    e.sum += delta; e.n += 1;
    if (src) e.rated.push(src); else e.stated = true;
  };
  for (const [id, op] of Object.entries(profile.opinions || {})) {
    const t = byId[id];
    if (!t || op.rating == null) continue;
    const delta = stopFor(op.rating).fit - 3;
    for (const f of features(t)) add(f, delta, { id, delta });
  }
  const s = profile.starting || {};
  for (const g of s.genres || []) add('g:' + g, 1, null);
  for (const x of s.tags || []) add('t:' + x, 1, null);
  for (const fr of s.franchises || []) add('f:' + fr, 1, null);
  for (const id of s.examples || []) {
    const t = byId[id];
    if (!t || profile.opinions?.[id]?.rating != null) continue;
    for (const f of features(t)) add(f, 0.8, null);
  }
  return m;
}

export function predict(profile, t, model) {
  const ex = explicitFit(profile.opinions?.[t.id]);
  if (ex) return { fit: ex.fit, conf: 'explicit', ex };
  const fs = features(t);
  let num = 0, den = 0, all = 0;
  const contrib = [];
  const support = new Set();
  let stated = false;
  for (const f of fs) {
    const tw = FEATURE_WEIGHT[f[0]];
    all += tw;
    const e = model[f];
    if (!e) continue;
    const w = e.sum / (e.n + 2);
    num += w * tw; den += tw;
    contrib.push({ f, w: w * tw, rated: e.rated });
    e.rated.forEach(r => support.add(r.id));
    if (e.stated) stated = true;
  }
  if (!den) return { fit: null, conf: 'unknown' };
  const fit = Math.max(1, Math.min(5, 3 + (num / den) * 2 * Math.sqrt(den / all)));
  const conf = support.size >= 2 ? 'strong' : (support.size === 1 || stated) ? 'weak' : 'unknown';
  contrib.sort((a, b) => b.w - a.w);
  return { fit, conf, contrib, stated: stated && support.size === 0 };
}

export const effective = p => 3 + ((p.fit ?? 3) - 3) * CONF_WEIGHT[p.conf];

const rank = (c, list) => list.indexOf(c);
export function strictestLimit(viewers, kind) {
  const scale = kind === 'tv' ? TV_CERTS : MOVIE_CERTS;
  let best = null;
  for (const v of viewers) {
    const l = v.limits?.[kind];
    if (l && (best == null || rank(l, scale) < rank(best, scale))) best = l;
  }
  return best;
}

export function bestOffer(t, household, prefs = {}) {
  const subs = new Set([...(household.services || []), ...(household.addons || [])]);
  const sub = (t.offers || []).find(o => o.type === 'sub' && subs.has(o.service));
  if (sub) return sub;
  const r = household.rentals || {};
  if (r.enabled && prefs.rentals !== false) {
    const rent = (t.offers || []).filter(o => (o.type === 'rent' || o.type === 'buy') && (o.price ?? Infinity) <= (r.ceiling ?? 0))
      .sort((a, b) => a.price - b.price)[0];
    if (rent) return rent;
  }
  return null;
}

export function eligibility(t, ctx) {
  const { viewers, household, prefs = {}, session = {} } = ctx;
  if (t.status === 'upcoming') return { ok: false, why: 'upcoming' };
  if (t.stale) return { ok: false, why: 'stale' }; // unverified availability never counts as tonight
  if (prefs.format && prefs.format !== 'either' && t.type !== prefs.format) return { ok: false, why: 'format' };
  const offer = bestOffer(t, household, prefs);
  if (!offer) return { ok: false, why: 'unavailable' };
  if (prefs.maxMinutes) {
    if (t.runtime == null) return { ok: false, why: 'runtime-unknown' };
    if (t.runtime > prefs.maxMinutes) return { ok: false, why: 'too-long' };
  }
  const kind = t.type === 'series' ? 'tv' : 'movie';
  const limit = strictestLimit(viewers, kind);
  if (limit) {
    const scale = kind === 'tv' ? TV_CERTS : MOVIE_CERTS;
    if (!t.cert || rank(t.cert, scale) < 0 || rank(t.cert, scale) > rank(limit, scale)) return { ok: false, why: 'content' };
  }
  if (viewers.some(v => v.hides?.[t.id])) return { ok: false, why: 'hidden' };
  if (session.passed?.[t.id] || session.shortlist?.includes(t.id)) return { ok: false, why: 'session' };
  if (!prefs.rewatch && viewers.some(v => hasSeen(v, t.id))) return { ok: false, why: 'seen' };
  if (prefs.moods?.length) {
    const want = new Set(MOODS.filter(m => prefs.moods.includes(m.id)).flatMap(m => m.genres));
    if (!t.genres.some(g => want.has(g))) return { ok: false, why: 'mood' };
  }
  return { ok: true, offer };
}

export function scoreTitle(t, viewers, models) {
  const fits = {};
  for (const v of viewers) fits[v.id] = predict(v, t, models[v.id]);
  const eff = viewers.map(v => effective(fits[v.id]));
  const floor = Math.min(...eff);
  const avg = eff.reduce((a, b) => a + b, 0) / eff.length;
  const known = viewers.filter(v => fits[v.id].conf !== 'unknown').length;
  return { fits, floor, avg, known };
}

const bucket = x => Math.round(x * 4) / 4;
export function compare(a, b) {
  return (bucket(b.floor) - bucket(a.floor)) || (b.avg - a.avg) || (b.title.pop || 0) - (a.title.pop || 0);
}

export function rankTitles(catalog, ctx) {
  const byId = Object.fromEntries(catalog.map(t => [t.id, t]));
  const models = Object.fromEntries(ctx.viewers.map(v => [v.id, tasteModel(v, byId)]));
  const out = [];
  for (const t of catalog) {
    const e = eligibility(t, ctx);
    if (!e.ok) continue;
    out.push({ title: t, offer: e.offer, ...scoreTitle(t, ctx.viewers, models) });
  }
  out.sort(compare);
  for (const it of out) it.reason = explain(it, ctx, byId);
  return out;
}

// Up to n picks, best first, holding back near-duplicates when a similarly good alternative exists.
export function pickSet(ranked, n = 3, avoid = {}) {
  const picks = [];
  const pool = ranked.filter(r => !avoid.ids?.has(r.title.id));
  const clash = (r) => picks.some(p => (p.title.franchise && p.title.franchise === r.title.franchise) || p.title.genres[0] === r.title.genres[0])
    || (avoid.genres && avoid.genres.has(r.title.genres[0]));
  for (const r of pool) {
    if (picks.length >= n) break;
    if (picks.length === 0 && !(avoid.genres && avoid.genres.has(r.title.genres[0]))) { picks.push(r); continue; }
    if (!clash(r)) { picks.push(r); continue; }
    const alt = pool.find(x => !picks.includes(x) && x !== r && !clash(x) && r.floor - x.floor <= 0.35 && pool.indexOf(x) > pool.indexOf(r));
    if (!alt) picks.push(r);
  }
  for (const r of pool) { if (picks.length >= n) break; if (!picks.includes(r)) picks.push(r); }
  return picks;
}

function phrase(f) {
  const [k, v] = [f[0], f.slice(2)];
  if (k === 'g') return GENRES[v]?.[1] || v;
  if (k === 'f') return FRANCHISES[v] || v;
  return THEMES[v] || (MODIFIERS[v] ? null : v);
}
const likedIds = c => new Set(c.rated.filter(r => r.delta > 0).map(r => r.id));
const cooccur = (a, b) => { const B = likedIds(b); return [...likedIds(a)].some(id => B.has(id)); };
// "light mysteries" only when one liked title was both light and a mystery.
function featurePhrase(contrib) {
  const pos = contrib.filter(c => c.w > 0);
  const main = pos.find(c => phrase(c.f));
  if (!main) return null;
  const mod = main.f.startsWith('g:') && pos.find(c => c.f.startsWith('t:') && MODIFIERS[c.f.slice(2)] && cooccur(c, main));
  return mod ? `${MODIFIERS[mod.f.slice(2)]} ${phrase(main.f)}` : phrase(main.f);
}
const joinNames = xs => xs.length < 2 ? xs.join('') : xs.length === 2 ? `${xs[0]} and ${xs[1]}` : `${xs.slice(0, -1).join(', ')}, and ${xs.at(-1)}`;
const groupWord = n => n === 2 ? 'You both' : n === 3 ? 'All three of you' : n === 4 ? 'All four of you' : 'Everyone';
const RATING_VERB = { 3: 'liked', 4: 'really liked', 5: 'loved' };

export function fmtRuntime(m) { if (m == null) return 'Runtime unknown'; const h = Math.floor(m / 60), r = m % 60; return h ? `${h}h${r ? ' ' + r + 'm' : ''}` : `${r}m`; }

export function explain(item, ctx, byId) {
  const { viewers, prefs = {} } = ctx;
  const t = item.title;
  const tail = prefs.maxMinutes ? (t.type === 'series' ? `, and an episode fits your ${prefs.maxMinutes} minutes` : `, and it fits your ${prefs.maxMinutes} minutes`) : '';
  const parts = [];
  // Explicit opinions about this title come first.
  for (const v of viewers) {
    const p = item.fits[v.id];
    if (p.conf !== 'explicit') continue;
    const ex = p.ex;
    if (ex.kind === 'willing' && ex.value === 'first') parts.push({ v, s: `${v.name} would pick it first`, w: 5 });
    else if (ex.kind === 'willing' && ex.value === 'yes') parts.push({ v, s: `${v.name} is happy to watch it`, w: 3.75 });
    else if (ex.kind === 'rating' && RATING_VERB[ex.value]) parts.push({ v, s: `${v.name} ${RATING_VERB[ex.value]} it`, w: p.fit });
  }
  const positives = viewers.filter(v => ['explicit', 'strong'].includes(item.fits[v.id].conf) && item.fits[v.id].fit >= 3.4);
  if (parts.length === viewers.length && viewers.length > 1 && parts.every(p => p.s.endsWith(' liked it') || p.s.endsWith(' loved it') || p.s.endsWith(' really liked it'))) {
    return `${groupWord(viewers.length)} have rated it well before${tail}.`;
  }
  // Shared taste: only claim it when every viewer's profile supports it.
  if (viewers.length > 1 && positives.length === viewers.length && parts.length === 0) {
    const shared = sharedFeature(viewers.map(v => item.fits[v.id]));
    if (shared) return `${groupWord(viewers.length)} liked ${shared}${tail}.`;
  }
  for (const v of viewers) {
    const p = item.fits[v.id];
    if (p.conf === 'strong' && p.fit >= 3.4) {
      // Cite the liked title that shares the most with this one.
      const score = {};
      for (const c of p.contrib) for (const r of c.rated) if (r.delta > 0) score[r.id] = (score[r.id] || 0) + FEATURE_WEIGHT[c.f[0]] * r.delta;
      const best = Object.entries(score).sort((x, y) => y[1] - x[1])[0];
      const src = best && byId[best[0]];
      if (src) {
        parts.push({ v, s: `${v.name} liked ${src.title}`, w: p.fit });
      }
    } else if (p.conf === 'weak' && p.fit > 3.2) {
      const ph = featurePhrase(p.contrib);
      if (ph) parts.push({ v, s: p.stated ? `${v.name} picked ${ph} as a favorite` : `${v.name} has liked ${ph}`, w: p.fit - 1 });
    }
  }
  if (parts.length) {
    parts.sort((a, b) => b.w - a.w);
    return cap(joinNames(parts.slice(0, 2).map(p => p.s))) + tail + '.';
  }
  return sparse(item);
}
function sparse(item) {
  const t = item.title;
  const g = GENRES[t.genres[0]]?.[0] || t.genres[0];
  const len = t.runtime ? (t.type === 'series' ? `${g} series with ${t.runtime}-minute episodes` : `${t.runtime}-minute ${g}`) : g;
  const where = item.offer.type === 'sub' ? `on ${serviceName(item.offer.service)}, one of your services` : `to rent on ${serviceName(item.offer.service)}`;
  return `${cap(article(len))} ${where}.`;
}
function sharedFeature(preds) {
  const maps = preds.map(p => Object.fromEntries((p.contrib || []).filter(c => c.w > 0 && likedIds(c).size).map(c => [c.f, c])));
  const shared = Object.keys(maps[0]).filter(f => maps.every(m => m[f]));
  const named = shared.filter(f => phrase(f));
  if (!named.length) return null;
  const order = f => ({ f: 0, t: 1, g: 2 })[f[0]];
  named.sort((a, b) => order(a) - order(b));
  if (named[0].startsWith('g:')) {
    for (const g of named.filter(f => f.startsWith('g:'))) {
      const mod = shared.find(f => f.startsWith('t:') && MODIFIERS[f.slice(2)] && maps.every(m => cooccur(m[f], m[g])));
      if (mod) return `${MODIFIERS[mod.slice(2)]} ${phrase(g)}`;
    }
  }
  return phrase(named[0]);
}
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const article = ph => (/^[aeiou8]/i.test(ph) ? 'an ' : 'a ') + ph;

// When nothing qualifies, name the constraint and one specific adjustment. Content limits and hides are never relaxed.
export function zeroMatchHelp(catalog, ctx) {
  const why = {};
  for (const t of catalog) { const e = eligibility(t, ctx); if (!e.ok) why[e.why] = (why[e.why] || 0) + 1; }
  const p = ctx.prefs || {};
  const tries = [];
  if (p.maxMinutes) {
    const next = p.maxMinutes < 120 ? 120 : p.maxMinutes < 150 ? 150 : null;
    if (next) tries.push({ label: `Allow up to ${next} minutes`, patch: { maxMinutes: next }, msg: `Nothing fits ${p.maxMinutes} minutes with these settings.` });
    tries.push({ label: 'Remove the time limit', patch: { maxMinutes: null }, msg: `Nothing fits ${p.maxMinutes} minutes with these settings.` });
  }
  if (p.moods?.length) tries.push({ label: 'Drop the mood filter', patch: { moods: [] }, msg: `No ${MOODS.filter(m => p.moods.includes(m.id)).map(m => m.label.toLowerCase()).join(' or ')} titles fit the other settings.` });
  if (p.format && p.format !== 'either') tries.push({ label: p.format === 'movie' ? 'Include TV series' : 'Include movies', patch: { format: 'either' }, msg: `No ${p.format === 'movie' ? 'movies' : 'series'} fit these settings.` });
  if (!p.rewatch) tries.push({ label: 'Allow rewatches', patch: { rewatch: true }, msg: 'Someone here has seen everything that fits.' });
  for (const tr of tries) {
    const prefs = { ...p, ...tr.patch };
    const n = catalog.filter(t => eligibility(t, { ...ctx, prefs }).ok).length;
    if (n) return { ...tr, count: n, why };
  }
  return { label: null, msg: 'Nothing on your services fits tonight’s viewers. Content limits and personal hides stay in place, so try adding a service or turning on rentals.', why };
}

// Starter batch for rating: named favorites first, then recognizable titles from a rolling 20-year window, varied.
export function onboardingBatch(profile, catalog, { shown = new Set(), n = 10, year = new Date().getFullYear() } = {}) {
  const s = profile.starting || {};
  const lim = profile.limits?.movie;
  const okCert = t => !lim || (t.cert && rank(t.cert, MOVIE_CERTS) >= 0 && rank(t.cert, MOVIE_CERTS) <= rank(lim, MOVIE_CERTS));
  const fresh = t => t.type === 'movie' && t.status !== 'upcoming' && !profile.opinions?.[t.id] && !shown.has(t.id) && okCert(t);
  const out = [];
  for (const id of s.examples || []) { const t = catalog.find(x => x.id === id); if (t && fresh(t)) out.push(t); }
  const pool = catalog.filter(t => fresh(t) && t.year >= year - 20 && !out.includes(t)).map(t => {
    let sc = t.pop || 50;
    if (t.genres.some(g => (s.genres || []).includes(g))) sc += 12;
    if ((t.tags || []).some(x => (s.tags || []).includes(x))) sc += 6;
    if (t.franchise && (s.franchises || []).includes(t.franchise)) sc += 14;
    return { t, sc };
  });
  const gCount = {}, fCount = {};
  for (const t of out) { gCount[t.genres[0]] = (gCount[t.genres[0]] || 0) + 1; if (t.franchise) fCount[t.franchise] = (fCount[t.franchise] || 0) + 1; }
  while (out.length < n && pool.length) {
    let best = -1, bestSc = -Infinity;
    pool.forEach((c, i) => {
      const fr = c.t.franchise;
      const frCap = fr && (s.franchises || []).includes(fr) ? 3 : 1;
      let sc = c.sc - (gCount[c.t.genres[0]] || 0) * 14 - Math.floor((year - c.t.year) / 5) * 0;
      if (fr && (fCount[fr] || 0) >= frCap) sc -= 200;
      if (sc > bestSc) { bestSc = sc; best = i; }
    });
    const [c] = pool.splice(best, 1);
    out.push(c.t);
    gCount[c.t.genres[0]] = (gCount[c.t.genres[0]] || 0) + 1;
    if (c.t.franchise) fCount[c.t.franchise] = (fCount[c.t.franchise] || 0) + 1;
  }
  return out.slice(0, n);
}

export function canVote(session) { return (session.viewers?.length || 0) >= 2 && (session.shortlist?.length || 0) >= 2; }

export function tallyVotes(votes, shortlist) {
  const totals = Object.fromEntries(shortlist.map(id => [id, 0]));
  let abstain = 0;
  for (const v of Object.values(votes || {})) { if (v && v in totals) totals[v]++; else abstain++; }
  const max = Math.max(0, ...Object.values(totals));
  const leaders = max > 0 ? shortlist.filter(id => totals[id] === max) : [];
  return { totals, abstain, leaders, tie: leaders.length > 1 };
}
