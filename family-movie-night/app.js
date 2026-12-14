import * as E from './engine.js';
import { createStore, defaultState, ui as uiStore } from './store.js';
import * as W from './wats.js';

{
const app = document.getElementById('app');
const layer = document.getElementById('layer');
let catalog = [], meta = {}, byId = {};
let ready = false;
const store = createStore(() => { if (ready) render(); });
const S = () => store.get();
let U = uiStore.load() || { view: 'picker', sel: [] };
let toast = null, toastTimer = null, sheet = null, armed = null;
const YEAR = new Date().getFullYear();

// ---------- helpers ----------
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const enc = encodeURIComponent;
const COLORS = ['#d4213d', '#1f6fd1', '#8a3ffc', '#0f8a5f', '#e0661b', '#c2187a', '#127c8c', '#6b4f2a'];
const prof = id => S().profiles.find(p => p.id === id);
const avatar = (p, sm) => `<span class="av${sm ? ' sm' : ''}" style="background:${COLORS[(p.color || 0) % COLORS.length]}" aria-hidden="true">${esc((p.name || '?').trim().charAt(0).toUpperCase() || '?')}</span>`;
const names = ids => { const n = ids.map(id => prof(id)?.name || 'Someone'); return n.length < 3 ? n.join(' and ') : n.slice(0, -1).join(', ') + ', and ' + n.at(-1); };
const ICON = {
  back: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  check: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
  plus: '<svg class="icon" style="width:34px;height:34px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
};
const GHUE = { scifi: 212, comedy: 38, romance: 340, adventure: 22, action: 4, drama: 268, family: 152, animation: 186, fantasy: 286, mystery: 228, thriller: 250, superhero: 356, musical: 318, sports: 118, reality: 30 };
const PAT = [
  'radial-gradient(circle,rgba(255,255,255,.55) 0 1.5px,transparent 2px) 0 0/16px 16px',
  'repeating-linear-gradient(90deg,rgba(255,255,255,.22) 0 8px,transparent 8px 16px)',
  'repeating-linear-gradient(45deg,rgba(255,255,255,.18) 0 6px,transparent 6px 14px)',
  'radial-gradient(circle at 70% 25%,rgba(255,255,255,.45) 0 22%,transparent 23%)',
];
function poster(t) {
  const h = GHUE[t.genres[0]] ?? 200, h2 = (GHUE[t.genres[1]] ?? h + 40) % 360;
  const pat = PAT[[...t.id].reduce((a, c) => a + c.charCodeAt(0), 0) % PAT.length];
  return `<div class="poster" style="background:linear-gradient(160deg,hsl(${h} 72% 46%),hsl(${h2} 62% 20%));--pat:${pat}" aria-hidden="true"><span>${esc(t.title)}</span><small>${t.year}</small></div>`;
}
const fmtDur = ms => { const s = Math.round(ms / 1000); return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`; };
const fmtDate = ts => new Date(ts).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const links = t => {
  const q = enc(`${t.title} ${t.year}`);
  return {
    trailer: `https://www.youtube.com/results?search_query=${enc(`${t.title} ${t.year} official trailer`)}`,
    imdb: `https://www.imdb.com/find/?q=${q}`, rt: `https://www.rottentomatoes.com/search?search=${enc(t.title)}`,
    mc: `https://www.metacritic.com/search/${enc(t.title)}/`, jw: `https://www.justwatch.com/us/search?q=${enc(t.title)}`,
  };
};
const offerText = o => !o ? 'Not on your services' : o.type === 'sub' ? `Included with ${E.serviceName(o.service)}` : `${o.type === 'buy' ? 'Buy' : 'Rent'} on ${E.serviceName(o.service)} · $${o.price.toFixed(2)}`;
const typeLabel = t => t.type === 'series' ? 'TV series' : 'Movie';
const lenLabel = t => t.type === 'series' ? (t.runtime ? `${t.runtime}m episodes` : 'Episode length unknown') : E.fmtRuntime(t.runtime);
const unverified = () => meta.verified ? ' <span class="badge">JustWatch</span>' : ' <span class="badge" title="Entered by hand. Confirm in the app before you settle in.">unverified</span>';

// ---------- Wat & Wat ----------
const watsOn = () => S().household.wats !== false;
const duo = (pose, lines, cls = '') => watsOn() ? W.duo(pose, lines?.[0], lines?.[1], cls) : '';
const brand = '<p class="brand"><span class="wordmark">WaT<b>WaT</b></span><span class="tagline">What To Watch Tonight</span></p>';
const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
function haptic(ms = 12) { try { navigator.vibrate?.(ms); } catch { /* not supported */ } }
function confetti() {
  if (!watsOn() || calm()) return;
  const c = document.createElement('div'); c.className = 'confetti'; c.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 24; i++) {
    const k = document.createElement('i'); const sz = 12 + Math.random() * 14;
    k.style.left = `${Math.random() * 100}%`; k.style.width = k.style.height = `${sz}px`; k.style.animationDelay = `${Math.random() * 0.5}s`;
    c.appendChild(k);
  }
  document.body.appendChild(c); setTimeout(() => c.remove(), 2600);
}

function go(view, patch = {}) { U = { ...U, ...patch, view }; uiStore.save(U); render(); window.scrollTo(0, 0); }
function saveUI() { uiStore.save(U); }

// ---------- sessions ----------
const cur = () => S().sessions.find(s => s.id === S().currentSessionId);
const defaultPrefs = () => ({ format: 'either', maxMinutes: null, moods: [], rewatch: false, rentals: true });
function newSession() {
  const s = { id: 's' + Date.now().toString(36), openedAt: Date.now(), viewers: [], prefs: defaultPrefs(), picks: [], shortlist: [], passed: {}, passCount: 0, recoverAt: 0, status: 'open', votes: {}, events: [] };
  S().sessions.push(s); S().currentSessionId = s.id; store.save(); return s;
}
function ensureSession() { const s = cur(); return s && s.status === 'open' ? s : newSession(); }
function startOver() {
  const s = cur();
  if (s && s.status === 'open' && (s.viewers.length || s.shortlist.length || s.passCount)) { s.status = 'abandoned'; s.endedAt = Date.now(); }
  newSession(); U.sel = []; go('picker');
}
const log = (s, t, id) => { s.events.push({ t, id, at: Date.now() }); };
const viewersOf = s => s.viewers.map(prof).filter(Boolean);
const ctxOf = s => ({ viewers: viewersOf(s), household: S().household, prefs: s.prefs, session: s });

// ---------- views ----------
const V = {};

V.picker = () => {
  const s = ensureSession();
  const sel = U.sel || [];
  const done = [...S().sessions].reverse().find(x => x.status === 'chosen' && x.watched == null && x.id !== s.id);
  const fu = done && byId[done.chosen] ? `<div class="panel alert"><b>Did you watch ${esc(byId[done.chosen].title)}?</b>
    <p class="small muted" style="margin:4px 0 10px">Chosen ${fmtDate(done.chosenAt)} by ${esc(names(done.viewers))}.</p>
    <div class="grid2"><button class="btn primary" data-act="fuYes" data-sid="${done.id}">Yes, rate it</button><button class="btn" data-act="fuNo" data-sid="${done.id}">We didn't</button></div></div>` : '';
  return `${brand}${duo('wave', W.LINES.picker[Math.min(sel.length, 5)])}<h1>Who's watching?</h1>${fu}
  <p class="muted" style="margin:8px 0 0">Tap everyone on the couch.</p>
  <div class="tiles" role="group" aria-label="Viewers">${S().profiles.map(p => `<button class="tile" data-act="toggle" data-id="${p.id}" aria-pressed="${sel.includes(p.id)}">${avatar(p)}<span class="name">${esc(p.name)}</span><span class="check">${ICON.check}</span></button>`).join('')}</div>
  <div class="minor" style="padding:0"><button data-act="go" data-v="profiles">Edit profiles</button><button data-act="go" data-v="household">Streaming services</button><button data-act="go" data-v="log">Pilot log</button></div>
  <div class="dock"><div><button class="btn primary" data-act="continue" ${sel.length ? '' : 'disabled'}>${sel.length ? `Continue with ${sel.length}` : 'Pick who’s watching'}</button></div></div>`;
};

V.lobby = () => {
  const s = ensureSession(); const vs = viewersOf(s);
  const resume = s.picks.length || s.shortlist.length;
  return `<div class="bar"><button class="back" data-act="go" data-v="picker" aria-label="Change viewers">${ICON.back}</button><span class="grow muted small">Tonight</span></div>
  <div class="hero"><div style="display:flex;gap:6px;margin-bottom:14px">${vs.map(p => avatar(p, true)).join('')}</div><h1>${esc(names(s.viewers))}</h1><p style="margin:8px 0 0;opacity:.9">${vs.length === 1 ? 'A movie for one.' : 'Let’s find something everyone can enjoy.'}</p></div>
  ${duo('liked', W.seedPick(W.LINES.lobby, s.id))}
  <button class="btn butter block" style="min-height:60px;font-size:19px" data-act="find">Find me a movie</button>
  ${resume ? `<button class="btn ghost block" style="margin-top:10px" data-act="go" data-v="picks">Back to tonight’s picks${s.shortlist.length ? ` (${s.shortlist.length} saved)` : ''}</button>` : ''}
  <div class="panel"><h3>Profiles</h3><ul class="list">${vs.map(p => {
    const n = Object.values(p.opinions).filter(o => o.rating != null || o.willing).length;
    return `<li>${avatar(p, true)}<span class="grow"><b>${esc(p.name)}</b><br><span class="small muted">${n ? `${n} movie${n === 1 ? '' : 's'} rated` : 'No ratings yet. Picks will lean on tonight’s choices.'}</span></span><button class="btn ${n < 5 ? 'butter' : 'ghost'}" data-act="startRate" data-pid="${p.id}" data-ret="lobby">${n < 5 ? 'Rate a few' : 'Rate more'}</button></li>`;
  }).join('')}</ul><p class="tiny muted">Profile setup time is tracked separately from tonight’s decision.</p></div>`;
};

V.tonight = () => {
  const s = ensureSession(), p = s.prefs, hh = S().household;
  const seg = (k, opts) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button class="chip" data-act="pref" data-k="${k}" data-val="${v}" aria-pressed="${String(p[k] ?? '') === String(v)}">${l}</button>`).join('')}</div>`;
  return `<div class="bar"><button class="back" data-act="go" data-v="lobby" aria-label="Back">${ICON.back}</button><h2 class="grow">What sounds good?</h2></div>
  <p class="muted" style="margin-top:0">All optional. Skip it with Surprise us.</p>
  ${duo(p.moods.includes('suspense') ? 'meh' : (p.moods.length || p.maxMinutes) ? 'liked' : 'wave', tonightLines(p))}
  <div class="row"><span class="lab">Format</span>${seg('format', [['movie', 'Movie'], ['series', 'TV series'], ['either', 'Either']])}</div>
  <div class="row"><span class="lab">Time we have</span>${seg('maxMinutes', [['', 'Any'], [60, '60m'], [90, '90m'], [120, '2h'], [150, '2½h']])}
    ${p.format !== 'movie' ? '<p class="tiny muted" style="margin:6px 0 0">Series fit by one episode.</p>' : ''}</div>
  <div class="row"><span class="lab">Mood</span><div class="chips">${E.MOODS.map(m => `<button class="chip" data-act="mood" data-id="${m.id}" aria-pressed="${p.moods.includes(m.id)}">${m.label}</button>`).join('')}</div></div>
  <div class="row"><span class="lab">Also</span><div class="chips">
    <button class="chip" data-act="flag" data-k="rewatch" aria-pressed="${!!p.rewatch}">Rewatches OK</button>
    ${hh.rentals.enabled ? `<button class="chip" data-act="flag" data-k="rentals" aria-pressed="${p.rentals !== false}">Rentals up to $${hh.rentals.ceiling.toFixed(2)}</button>` : ''}
  </div></div>
  <div class="dock"><div><button class="btn ghost" data-act="surprise">Surprise us</button><button class="btn primary" data-act="showPicks">Show picks</button></div></div>`;
};

function tonightLines(p) {
  const last = p.moods.at(-1);
  const little = last ? W.LINES.mood[last] : p.maxMinutes ? W.LINES.time[p.maxMinutes] : p.rewatch ? 'Comfort food. Respect.' : W.LINES.tonightDefault[1];
  const big = last === 'funny' ? 'Hee hee! Yes!' : (p.moods.length || p.maxMinutes || p.rewatch) ? 'Ooh, good choices.' : W.LINES.tonightDefault[0];
  return [big, little];
}

function prefSummary(p) {
  const bits = [p.format === 'movie' ? 'Movies' : p.format === 'series' ? 'TV series' : 'Movies or series'];
  if (p.maxMinutes) bits.push(`≤ ${p.maxMinutes} min`);
  if (p.moods.length) bits.push(E.MOODS.filter(m => p.moods.includes(m.id)).map(m => m.label).join(', '));
  if (p.rewatch) bits.push('rewatches OK');
  return bits.join(' · ');
}

function currentRanked(s) { return E.rankTitles(catalog, ctxOf(s)); }

V.picks = () => {
  const s = ensureSession();
  if (!s.viewers.length) { U.view = 'picker'; return V.picker(); }
  if (U.thinking && watsOn()) return `<div class="thinking"><div>${duo('think', ['Hmm.', 'Hmmmm.'], 'big-stage')}<p class="muted">Finding picks for ${esc(names(s.viewers))}…</p></div></div>`;
  const ranked = currentRanked(s);
  const map = Object.fromEntries(ranked.map(r => [r.title.id, r]));
  s.picks = s.picks.filter(id => map[id]);
  if (!s.picks.length && ranked.length) { s.picks = E.pickSet(ranked, 3).map(r => r.title.id); s.picks.forEach(id => log(s, 'shown', id)); store.save(); }
  const head = `<div class="bar"><button class="back" data-act="go" data-v="lobby" aria-label="Back">${ICON.back}</button><div class="grow"><b>Picks for ${esc(names(s.viewers))}</b><br><span class="small muted">${esc(prefSummary(s.prefs))}</span></div><button class="btn link" data-act="go" data-v="tonight">Change</button></div>`;
  let body = '';
  if (!ranked.length && !s.picks.length) {
    const h = E.zeroMatchHelp(catalog, ctxOf(s));
    body = `<div class="panel alert">${duo('meh', W.LINES.zero)}<h3>Nothing fits yet</h3><p>${esc(h.msg)}</p>${h.label ? `<button class="btn primary block" data-act="fix">${esc(h.label)}</button>` : ''}<button class="btn link" data-act="go" data-v="tonight">Change filters</button>${s.shortlist.length ? `<button class="btn link" data-act="sheet" data-k="shortlist">Review shortlist</button>` : ''}</div>`;
  } else {
    if (s.passCount - (s.recoverAt || 0) >= 3) {
      body += `<div class="panel alert">${duo('sad', W.LINES.recover)}<h3>Not feeling these?</h3><div style="display:grid;gap:8px;margin-top:10px">
      ${s.shortlist.length ? `<button class="btn" data-act="sheet" data-k="shortlist">Look at the shortlist (${s.shortlist.length})</button>` : ''}
      <button class="btn" data-act="different">Three different picks</button><button class="btn" data-act="go" data-v="tonight">Change one filter</button>
      <button class="btn link" data-act="dismissRecover">Keep going</button></div></div>`;
    }
    else body += duo('liked', W.seedPick(W.LINES.picksHead, s.id + s.passCount));
    body += s.picks.map(id => card(map[id], s)).join('');
    if (s.picks.length === 1 && ranked.length === 1) body += '<p class="small muted">That’s the only title that fits tonight’s settings.</p>';
  }
  const n = s.shortlist.length;
  return head + body + `<div class="dock"><div><button class="btn ${n ? 'butter' : 'ghost'}" data-act="sheet" data-k="shortlist">Shortlist${n ? ` (${n})` : ''}</button>${E.canVote(s) ? '<button class="btn primary" data-act="vote">Take a vote</button>' : ''}</div></div>`;
};

function scores(t) {
  if (t.scores?.length) return t.scores.map(x => `<span>${esc(x.source)} <b>${esc(x.value)}</b>/${esc(x.scale)}${x.votes ? ` (${Number(x.votes).toLocaleString()} votes)` : ''}</span>`).join(' · ');
  return '';
}

function card(r, s) {
  const t = r.title, L = links(t);
  const thin = s.viewers.every(id => ['unknown', 'weak'].includes(r.fits[id]?.conf));
  return `<article class="card" data-swipe="${t.id}" aria-label="${esc(t.title)}">
  <div class="swipe-hint r">${watsOn() ? W.face('big', 'grin') : ''}Maybe</div><div class="swipe-hint l">${watsOn() ? W.face('little', 'grumpy') : ''}Pass</div>
  <div class="stub">${poster(t)}<div><h3>${esc(t.title)}</h3>
    <div class="meta"><span>${t.year}</span><span>${typeLabel(t)}</span><span>${lenLabel(t)}</span>${t.cert ? `<span>${esc(t.cert)}</span>` : ''}</div>
    <div class="where">${esc(offerText(r.offer))}${unverified()}</div>
    <p class="premise">${esc(t.premise)}</p>
    ${scores(t) ? `<div class="meta">${scores(t)}</div>` : ''}</div></div>
  <p class="reason${thin ? ' thin' : ''}" style="margin:0 14px 12px">${esc(r.reason)}${thin ? '<br><span class="tiny muted">Profiles are still thin, so this leans on tonight’s choices.</span>' : ''}</p>
  <div class="acts"><button class="btn primary wide" data-act="choose" data-id="${t.id}">Choose this</button><button class="btn" data-act="maybe" data-id="${t.id}">Maybe tonight</button><button class="btn" data-act="pass" data-id="${t.id}">Pass tonight</button></div>
  <div class="minor"><a href="${L.trailer}" target="_blank" rel="noopener" data-act="trailer" data-id="${t.id}">Watch trailer</a><button data-act="sheet" data-k="hide" data-id="${t.id}">Hide for me</button><a href="${L.imdb}" target="_blank" rel="noopener">IMDb</a><a href="${L.rt}" target="_blank" rel="noopener">Rotten Tomatoes</a><a href="${L.mc}" target="_blank" rel="noopener">Metacritic</a></div>
</article>`;
}

function compareGrid(ids, s, withRemove) {
  const vs = viewersOf(s);
  return `<div class="compare">${ids.map(id => {
    const t = byId[id]; if (!t) return '';
    const r = E.rankTitles([t], { ...ctxOf(s), session: {}, prefs: { ...s.prefs, moods: [], maxMinutes: null, rewatch: true } })[0];
    return `<div>${poster(t)}<b>${esc(t.title)}</b><dl><dt>Where</dt><dd>${esc(offerText(r?.offer || E.bestOffer(t, S().household, s.prefs)))}</dd><dt>Length</dt><dd>${lenLabel(t)}</dd><dt>Year</dt><dd>${t.year}</dd><dt>Rated</dt><dd>${esc(t.cert || 'Unknown')}</dd></dl>
    ${r ? `<p class="small" style="margin:0">${esc(r.reason)}</p>` : ''}
    <button class="btn primary" data-act="choose" data-id="${id}">Choose this</button>
    <a class="btn ghost" href="${links(t).trailer}" target="_blank" rel="noopener" data-act="trailer" data-id="${id}">Trailer</a>
    ${withRemove ? `<button class="btn link" data-act="unshort" data-id="${id}">Remove</button>` : ''}</div>`;
  }).join('')}</div>${vs.length ? '' : ''}`;
}

V.vote = () => {
  const s = cur(); const vs = viewersOf(s); const st = U.vote || { i: 0, stage: 'handoff' };
  const head = `<div class="bar"><button class="back" data-act="go" data-v="picks" aria-label="Back to picks">${ICON.back}</button><span class="grow muted small">Shortlist vote · one phone</span></div>`;
  if (st.stage !== 'reveal') {
    const p = vs[st.i];
    if (st.stage === 'handoff') return head + `${duo('wave', [`Pass the phone to ${p.name}!`, W.LINES.handoff[1]])}<div class="rate" style="margin-top:16px">${avatar(p)}<h1>Pass the phone to ${esc(p.name)}</h1><p class="muted">Votes stay hidden until everyone has had a turn.</p><button class="btn primary block" data-act="voteReady">I’m ${esc(p.name)}</button></div>`;
    return head + `<h2>${esc(p.name)}, pick one favorite</h2><div style="display:grid;gap:10px;margin-top:16px">${s.shortlist.map(id => `<button class="btn block" style="justify-content:flex-start;min-height:64px" data-act="voteFor" data-id="${id}">${esc(byId[id].title)} <span class="muted small">${lenLabel(byId[id])}</span></button>`).join('')}<button class="btn ghost block" data-act="voteFor" data-id="">Abstain</button></div>`;
  }
  const r = E.tallyVotes(s.votes, s.shortlist);
  const max = Math.max(1, ...Object.values(r.totals));
  const order = [...s.shortlist].sort((a, b) => r.totals[b] - r.totals[a]);
  return head + `${duo(r.tie ? 'tie' : r.leaders.length ? 'yay' : 'sad', r.tie ? W.LINES.tie : r.leaders.length ? W.LINES.winner : W.LINES.abstain)}<h1>${r.tie ? 'It’s a tie' : r.leaders.length ? `${esc(byId[r.leaders[0]].title)} leads` : 'Everyone abstained'}</h1>
  <div class="panel">${order.map(id => `<div style="margin:8px 0"><div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(byId[id].title)}</b><span>${r.totals[id]}</span></div><div class="vote-bar" style="width:${(r.totals[id] / max) * 100}%;${r.totals[id] ? '' : 'opacity:.2;width:6px'}"></div></div>`).join('')}
  ${r.abstain ? `<p class="small muted">${r.abstain} abstained.</p>` : ''}</div>
  <p class="small muted">${r.tie ? 'Here are the tied titles side by side. Watch the trailers and decide together.' : 'The vote is advice. You make the call.'} Votes end with tonight and never become ratings.</p>
  ${compareGrid(r.tie ? r.leaders : order, s, false)}`;
};

V.chosen = () => {
  const s = cur(); const t = byId[s?.chosen];
  if (!t) { U.view = 'picker'; return V.picker(); }
  const o = E.bestOffer(t, S().household, s.prefs) || E.bestOffer(t, { ...S().household, rentals: { enabled: true, ceiling: 99 } });
  const svc = o && E.SERVICES.find(x => x.id === o.service);
  const took = s.chosenAt - s.openedAt;
  const others = S().sessions.filter(x => x.status === 'chosen' && x.id !== s.id).map(x => x.chosenAt - x.openedAt);
  const pair = W.seedPick(W.LINES.chosen, s.id);
  const big = others.length && took < Math.min(...others) ? W.LINES.record : took <= 5 * 60000 ? W.LINES.fast : pair[0];
  return `${duo('yay', [big, pair[1]], 'big-stage')}<div class="hero"><p style="margin:0 0 6px;font-weight:800;opacity:.9">Tonight’s pick</p><h1>${esc(t.title)}</h1><p style="margin:8px 0 0">${t.year} · ${typeLabel(t)} · ${lenLabel(t)}${t.cert ? ' · ' + esc(t.cert) : ''}</p></div>
  <div class="stub" style="display:grid;grid-template-columns:120px minmax(0,1fr);gap:14px">${poster(t)}<div><div class="where">${esc(offerText(o))}${unverified()}</div><p class="premise">${esc(t.premise)}</p><p class="small muted">Decided in ${fmtDur(s.chosenAt - s.openedAt)}.</p></div></div>
  <div style="display:grid;gap:10px;margin-top:16px">
    ${svc ? `<a class="btn primary block" href="${svc.url}" target="_blank" rel="noopener" data-act="provider" data-id="${t.id}">Open ${esc(svc.name)}</a>` : ''}
    <a class="btn ghost block" href="${/^https:\/\//.test(t.watchLink || '') ? esc(t.watchLink) : links(t).jw}" target="_blank" rel="noopener" data-act="provider" data-id="${t.id}">Check where it’s streaming (JustWatch)</a>
  </div>
  <p class="small muted">Opening a link doesn’t mark it watched. Next time you open the app, we’ll ask whether you watched it and let each person rate it.</p>
  <div class="dock"><div><button class="btn ghost" data-act="changeMind">Change our mind</button><button class="btn butter" data-act="startOver">Done</button></div></div>`;
};

// ----- rating -----
const RATER = `<div class="rater rate" style="width:100%">
  <div class="rating-label" id="rl" aria-live="polite">Not rated yet</div>
  <div id="scene" data-v=""></div>
  <p class="bubble big" id="rq" hidden></p>
  <div class="shrug" id="sh"></div>
  <div class="slider"><input type="range" min="1" max="5" step="1" value="3" id="rg" class="untouched" aria-label="Your rating" aria-valuetext="Not rated yet">
  <div class="stops">${E.STOPS.map(st => `<button class="stop" data-act="stop" data-v="${st.v}" aria-pressed="false">${st.label}</button>`).join('')}</div></div></div>`;

function paintRater(v) {
  const rg = document.getElementById('rg'); if (!rg) return;
  const st = E.STOPS.find(x => x.v === v);
  document.getElementById('rl').textContent = st ? st.label : 'Not rated yet';
  rg.classList.toggle('untouched', !st); if (st) rg.value = v;
  rg.setAttribute('aria-valuetext', st ? st.label : 'Not rated yet');
  const sc = document.getElementById('scene');
  if (sc && sc.dataset.v !== String(v || 0)) { sc.innerHTML = W.bucketScene(v || 0); sc.dataset.v = String(v || 0); }
  const q = document.getElementById('rq');
  if (q) {
    const [b, l] = W.LINES.rate[v || 0]; const who = b ? 'big' : 'little';
    q.hidden = !watsOn(); q.className = `bubble ${who}`;
    q.innerHTML = `<span class="who">${who === 'big' ? 'Big Wat' : 'Little Wat'}</span>${W.esc(b || l)}`;
  }
  document.getElementById('sh').textContent = v === 1 ? '¯\\_(ツ)_/¯' : '';
  document.querySelectorAll('.stop').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.v === v)));
  const save = document.getElementById('rsave'); if (save) save.disabled = U.view === 'followup' ? !(v || U.fu?.draft?.again) : !(v || U.rate?.draft?.willing);
}

function willingRow(d) {
  return `<div class="row" style="width:100%;text-align:left"><span class="lab">Would you watch it again? <span class="muted small">Optional</span></span>
  <div class="chips">${Object.entries(E.WILLING).map(([k, w]) => `<button class="chip" data-act="willing" data-v="${k}" aria-pressed="${d.willing === k}">${k === 'first' ? 'I’d pick it first' : k === 'yes' ? 'Happy to' : 'I’d pass'}</button>`).join('')}</div>
  ${d.willing === 'pass' ? `<div class="chips" style="margin-top:8px">${E.PASS_REASONS.map(r => `<button class="chip" data-act="wreason" data-v="${r.id}" aria-pressed="${d.reason === r.id}">${r.label}</button>`).join('')}</div>` : ''}</div>`;
}

function startRate(pid, ret, ids) {
  const p = prof(pid);
  const queue = ids || E.onboardingBatch(p, catalog, { year: YEAR }).map(t => t.id);
  U.rate = { pid, queue, i: 0, shown: [...queue], hist: [], ret, startedAt: Date.now(), count: 0, single: !!ids, draft: draftFor(p, queue[0]) };
  go('rate');
}
function draftFor(p, id) { const o = p?.opinions?.[id]; return { rating: o?.rating ?? null, willing: o?.willing ?? null, reason: o?.reason ?? null }; }

V.rate = () => {
  const R = U.rate; const p = prof(R?.pid);
  if (!p) { U.view = 'picker'; return V.picker(); }
  const head = `<div class="bar"><button class="back" data-act="rateDone" aria-label="Done">${ICON.back}</button><div class="grow"><b>${esc(p.name)}’s turn</b><br><span class="small muted">${R.single ? 'Edit rating' : `${Math.min(R.i + 1, R.queue.length)} of ${R.queue.length}`}</span></div>${R.hist.length ? '<button class="btn link" data-act="rateUndo">Undo</button>' : ''}</div>`;
  const search = R.single ? '' : `<details class="panel" ${U.q ? 'open' : ''}><summary style="font-weight:800;cursor:pointer;min-height:32px">Add a favorite from any year</summary>
    <input type="search" id="q" placeholder="Search titles" value="${esc(U.q || '')}" data-on="search" style="margin-top:10px" aria-label="Search titles">
    <ul class="list" id="qr">${searchResults(p)}</ul><p class="tiny muted">Searches this pilot’s catalog. The live catalog comes with the TMDB connection.</p></details>`;
  if (R.i >= R.queue.length) {
    return head + `<div class="rate" style="margin-top:20px"><h1>${R.count ? `${R.count} done. Nice.` : 'That’s the batch.'}</h1><p class="muted">Every rating saves as you go. You can stop any time.</p>
    <button class="btn butter block" data-act="rateMore">More movies</button><button class="btn ghost block" data-act="rateDone">Done for now</button></div>` + search;
  }
  const t = byId[R.queue[R.i]];
  return head + `<div class="rate">${poster(t)}<div><h2>${esc(t.title)}</h2><span class="muted">${t.year}${t.franchise && E.FRANCHISES[t.franchise] ? ' · ' + esc(E.FRANCHISES[t.franchise]) : ''}</span></div>
  ${RATER}${willingRow(R.draft)}</div>
  <div style="display:flex;justify-content:center;gap:14px;flex-wrap:wrap">${R.single ? '' : '<button class="btn link" data-act="rateMore">More movies</button>'}<button class="btn link" data-act="rateDone">Done for now</button></div>
  ${search}
  <div class="dock"><div><button class="btn ghost" data-act="rateUnseen">Haven’t seen it</button><button class="btn primary" id="rsave" data-act="rateSave" disabled>Save rating</button></div></div>`;
};

function searchResults(p) {
  const q = (U.q || '').trim().toLowerCase(); if (q.length < 2) return '';
  return catalog.filter(t => t.status !== 'upcoming' && t.title.toLowerCase().includes(q)).slice(0, 6)
    .map(t => `<li><span class="grow">${esc(t.title)} <span class="muted small">${t.year}</span>${p.opinions[t.id] ? ' <span class="badge">rated</span>' : ''}</span><button class="btn" data-act="rateAdd" data-id="${t.id}">Rate</button></li>`).join('') || '<li class="muted small">No match in the pilot catalog.</li>';
}

V.followup = () => {
  const F = U.fu; const s = S().sessions.find(x => x.id === F?.sid); const t = byId[s?.chosen];
  if (!t) { U.view = 'picker'; return V.picker(); }
  const p = prof(s.viewers[F.i]);
  if (!p) { U.fu.i++; return F.i < s.viewers.length ? V.followup() : V.picker(); }
  const d = F.draft || {};
  return `<div class="bar"><button class="back" data-act="go" data-v="picker" aria-label="Back">${ICON.back}</button><div class="grow"><b>${esc(p.name)}’s turn</b><br><span class="small muted">${F.i + 1} of ${s.viewers.length}</span></div></div>
  ${duo('wave', W.LINES.followup)}<div class="rate">${poster(t)}<h2>How was ${esc(t.title)}?</h2>${RATER}
  <div class="row" style="width:100%;text-align:left"><span class="lab">Would you have picked it again?</span><div class="seg"><button class="chip" data-act="again" data-v="yes" aria-pressed="${d.again === 'yes'}">Yes</button><button class="chip" data-act="again" data-v="no" aria-pressed="${d.again === 'no'}">No</button></div></div></div>
  <div class="dock"><div><button class="btn ghost" data-act="fuSkip">Skip</button><button class="btn primary" id="rsave" data-act="fuSave" ${d.rating || d.again ? '' : 'disabled'}>Save</button></div></div>`;
};

// ----- profiles and settings -----
V.profiles = () => `<div class="bar"><button class="back" data-act="go" data-v="picker" aria-label="Back">${ICON.back}</button><h2 class="grow">Profiles</h2></div>
  <ul class="list">${S().profiles.map(p => {
    const n = Object.values(p.opinions).filter(o => o.rating != null || o.willing).length, h = Object.keys(p.hides).length;
    return `<li>${avatar(p, true)}<span class="grow"><b>${esc(p.name)}</b><br><span class="small muted">${n} rated${h ? ` · ${h} hidden` : ''}</span></span><button class="btn" data-act="openProfile" data-pid="${p.id}">Edit</button></li>`;
  }).join('')}</ul>
  <button class="btn ghost block" style="margin-top:16px" data-act="addProfile">Add a viewer</button>
  <p class="small muted">A new viewer can join tonight with an empty profile.</p>`;

V.profile = () => {
  const p = prof(U.pid); if (!p) { U.view = 'profiles'; return V.profiles(); }
  const st = p.starting || (p.starting = {});
  const ops = Object.entries(p.opinions).sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0));
  const opLabel = o => [o.rating != null ? E.STOPS.find(x => x.v === o.rating).label : null, o.willing ? E.WILLING[o.willing].label + (o.reason ? ` (${(E.PASS_REASONS.find(r => r.id === o.reason) || { label: o.reason }).label.toLowerCase()})` : '') : null, o.seen === false ? 'Haven’t seen it' : null].filter(Boolean).join(' · ');
  return `<div class="bar"><button class="back" data-act="go" data-v="profiles" aria-label="Back">${ICON.back}</button><h2 class="grow">${esc(p.name)}</h2>${avatar(p, true)}</div>
  <div class="row"><label for="pname">Name</label><input type="text" id="pname" value="${esc(p.name)}" data-on="pname" maxlength="24" autocomplete="off"></div>
  <div class="row"><span class="lab">Avatar color</span><div class="chips">${COLORS.map((c, i) => `<button class="chip" data-act="color" data-v="${i}" aria-pressed="${p.color === i}" aria-label="Color ${i + 1}" style="width:44px;padding:0;background:${c};border-color:${p.color === i ? 'var(--ink)' : 'transparent'}"></button>`).join('')}</div></div>
  <button class="btn butter block" data-act="startRate" data-pid="${p.id}" data-ret="profile">Rate movies</button>
  <div class="row"><span class="lab">Favorite kinds of movies</span>${st.note ? `<p class="small muted" style="margin:-4px 0 8px">${esc(st.note)}</p>` : ''}
    <div class="chips">${Object.entries(E.GENRES).map(([k, v]) => `<button class="chip" data-act="startPref" data-k="genres" data-v="${k}" aria-pressed="${(st.genres || []).includes(k)}">${esc(v[0].charAt(0).toUpperCase() + v[0].slice(1))}</button>`).join('')}
    ${Object.entries(E.FRANCHISES).map(([k, v]) => `<button class="chip" data-act="startPref" data-k="franchises" data-v="${k}" aria-pressed="${(st.franchises || []).includes(k)}">${esc(v)}</button>`).join('')}</div>
    <p class="tiny muted">A favorite guides which movies we ask about. It never marks a series as watched.</p></div>
  <div class="row"><span class="lab">Content limits</span><div class="grid2">
    <label class="small">Movies<select data-on="limit" data-k="movie"><option value="">No limit</option>${E.LIMIT_OPTIONS.movie.map(c => `<option ${p.limits.movie === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
    <label class="small">TV<select data-on="limit" data-k="tv"><option value="">No limit</option>${E.LIMIT_OPTIONS.tv.map(c => `<option ${p.limits.tv === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label></div>
    <p class="tiny muted">When ${esc(p.name)} is watching, the strictest limit in the room applies.</p></div>
  <div class="row"><span class="lab">Ratings and opinions (${ops.length})</span>
    <ul class="list">${ops.map(([id, o]) => byId[id] ? `<li><span class="grow">${esc(byId[id].title)} <span class="muted small">${byId[id].year}</span><br><span class="small">${esc(opLabel(o))}</span></span><button class="btn link" data-act="editRating" data-id="${id}">Edit</button><button class="btn link" data-act="removeOp" data-id="${id}">Remove</button></li>` : '').join('') || '<li class="muted small">Nothing yet.</li>'}</ul></div>
  <div class="row"><span class="lab">Hidden for ${esc(p.name)}</span>
    <ul class="list">${Object.keys(p.hides).map(id => byId[id] ? `<li><span class="grow">${esc(byId[id].title)}</span><button class="btn" data-act="unhide" data-id="${id}">Unhide</button></li>` : '').join('') || '<li class="muted small">Nothing hidden.</li>'}</ul></div>
  <button class="btn link" style="color:var(--red)" data-act="delProfile">${armed === 'del:' + p.id ? `Tap again to delete ${esc(p.name)}` : 'Delete this viewer'}</button>`;
};

V.household = () => {
  const h = S().household, first = !h.servicesConfirmed;
  const row = (kind, x) => `<label class="check-row"><input type="checkbox" data-on="svc" data-kind="${kind}" data-id="${x.id}" ${h[kind].includes(x.id) ? 'checked' : ''}><span class="grow">${esc(x.name)}</span></label>`;
  return `<div class="bar">${first ? '' : `<button class="back" data-act="go" data-v="picker" aria-label="Back">${ICON.back}</button>`}<h2 class="grow">${first ? 'One-time setup' : 'Streaming services'}</h2></div>
  ${first ? `${brand}${duo('wave', ['Hi! We’re Wat & Wat.', 'We help you pick. Mostly he talks.'])}<p>Check the services this household pays for. Picks default to titles included with these. You can change this any time.</p>` : ''}
  <div class="panel">${E.SERVICES.map(x => row('services', x)).join('')}</div>
  <div class="panel"><span class="lab">Add-on channels</span>${E.ADDONS.map(x => row('addons', x)).join('')}</div>
  <div class="panel"><span class="lab">Paid rentals</span><label class="check-row"><input type="checkbox" data-on="rentals" ${h.rentals.enabled ? 'checked' : ''}><span class="grow">Allow rentals for an especially good match</span></label>
    ${h.rentals.enabled ? `<p class="small" style="margin:10px 0 6px">Price ceiling</p><div class="seg">${[2.99, 3.99, 5.99, 7.99].map(c => `<button class="chip" data-act="ceiling" data-v="${c}" aria-pressed="${h.rentals.ceiling === c}">$${c}</button>`).join('')}</div>` : '<p class="tiny muted">Off by default. Rentals only show up when you turn this on.</p>'}</div>
  ${first ? '' : `<div class="panel"><span class="lab">Wat &amp; Wat</span><label class="check-row"><input type="checkbox" data-on="wats" ${watsOn() ? 'checked' : ''}><span class="grow">Show Big Wat and Little Wat, their commentary, and the confetti</span></label></div>`}
  ${first ? '' : `<div class="panel small"><span class="lab">Catalog</span><p style="margin:0">${catalog.filter(t => t.status !== 'upcoming').length} titles available, ${catalog.filter(t => t.status === 'upcoming').length} upcoming. Region: ${esc(h.region)}. Offers checked ${esc(meta.checkedAt || 'unknown')}.</p><p class="muted" style="margin:6px 0 0">${esc(meta.source || '')}</p>
  <p class="muted" style="margin:6px 0 0">Saved ${store.mode() === 'account' ? 'to your Claude account, so it’s the same on every device you sign in on' : 'on this device only'}.</p>
  <div class="grid2" style="margin-top:10px"><button class="btn" data-act="copyData">Copy all data</button><button class="btn ghost" data-act="reset" style="color:var(--red)">${armed === 'reset' ? 'Tap again to erase' : 'Start fresh'}</button></div></div>`}
  ${first ? '<div class="dock"><div><button class="btn primary" data-act="confirmServices">These are ours</button></div></div>' : ''}`;
};

function weekendKey(ts) { const d = new Date(ts); const day = d.getDay(); if (![5, 6, 0].includes(day)) return null; const back = day === 0 ? 2 : day - 5; const f = new Date(d); f.setDate(d.getDate() - back); return f.toDateString(); }

V.log = () => {
  const ss = S().sessions.filter(s => s.viewers.length || s.status !== 'open');
  const chosen = ss.filter(s => s.status === 'chosen');
  const weekends = []; const seen = new Set();
  for (const s of chosen) { const k = weekendKey(s.chosenAt); if (k && !seen.has(k)) { seen.add(k); weekends.push(s); } }
  const first4 = weekends.slice(0, 4); const fast = first4.filter(s => s.chosenAt - s.openedAt <= 5 * 60000).length;
  const abandoned = ss.filter(s => s.status === 'abandoned').length;
  const times = chosen.map(s => s.chosenAt - s.openedAt).sort((a, b) => a - b);
  const med = times.length ? times[Math.floor(times.length / 2)] : null;
  const setup = S().setupLog.reduce((a, x) => a + x.ms, 0);
  const regret = chosen.flatMap(s => Object.entries(s.followup || {}).map(([pid, f]) => ({ pid, again: f.again, s })));
  const noAgain = regret.filter(r => r.again === 'no');
  return `<div class="bar"><button class="back" data-act="go" data-v="picker" aria-label="Back">${ICON.back}</button><h2 class="grow">Pilot log</h2></div>
  <div class="hero"><p style="margin:0;font-weight:800">Target: under 5 minutes on 3 of the first 4 weekends</p><div class="stat" style="margin-top:10px">${fast} of ${first4.length}</div><p style="margin:6px 0 0;opacity:.9">${first4.length < 4 ? `${4 - first4.length} weekend trial${4 - first4.length === 1 ? '' : 's'} to go.` : fast >= 3 ? 'Target met.' : 'Target missed. Look at the passes below.'}</p></div>
  ${first4.length >= 4 && fast >= 3 ? duo('yay', W.LINES.logMet) : duo('think', W.LINES.logOpen)}
  <div class="grid2"><div class="panel"><div class="stat">${med == null ? '–' : fmtDur(med)}</div><span class="small muted">Median time to decide</span></div><div class="panel"><div class="stat">${abandoned}</div><span class="small muted">Abandoned sessions</span></div>
  <div class="panel"><div class="stat">${setup ? fmtDur(setup) : '–'}</div><span class="small muted">Profile setup, measured separately</span></div><div class="panel"><div class="stat">${noAgain.length}</div><span class="small muted">“Wouldn’t pick it again” answers</span></div></div>
  ${noAgain.length ? `<p class="small">${esc([...new Set(noAgain.map(r => prof(r.pid)?.name || 'Someone'))].join(', '))} said no at least once. A fast pick one person keeps regretting is a poor result.</p>` : ''}
  <h3 style="margin:20px 0 8px">Sessions</h3>
  <ul class="list">${[...ss].reverse().map(s => {
    const passes = Object.entries(s.passed || {});
    const out = s.status === 'chosen' ? `Chose <b>${esc(byId[s.chosen]?.title)}</b> in ${fmtDur(s.chosenAt - s.openedAt)}${s.watched === true ? ' · watched' : s.watched === false ? ' · didn’t watch' : ''}` : s.status === 'abandoned' ? 'Abandoned' : 'In progress';
    const fu = Object.entries(s.followup || {}).map(([pid, f]) => `${esc(prof(pid)?.name || 'Someone')}: ${f.again === 'yes' ? 'would pick again' : f.again === 'no' ? 'would not pick again' : 'no answer'}`).join(' · ');
    return `<li style="display:block"><b>${fmtDate(s.openedAt)}</b> · ${esc(names(s.viewers) || 'No viewers')}<br><span class="small">${out}</span>
    ${passes.length ? `<br><span class="small muted">Passed: ${passes.map(([id, why]) => `${esc(byId[id]?.title || id)}${why ? ` (${esc(why)})` : ''}`).join(', ')}</span>` : ''}${fu ? `<br><span class="small muted">${fu}</span>` : ''}</li>`;
  }).join('') || '<li class="muted">No sessions yet.</li>'}</ul>
  <button class="btn ghost block" style="margin-top:14px" data-act="copyData">Copy pilot data</button>`;
};

// ---------- sheets and toast ----------
function renderLayer() {
  let h = '';
  if (sheet) {
    const s = cur();
    if (sheet.k === 'hide') {
      const t = byId[sheet.id];
      h = `<div class="sheet-bg" data-act="closeSheet"><div class="sheet" role="dialog" aria-modal="true" aria-label="Hide for whom" data-stop><h2>Hide ${esc(t.title)}</h2><p class="muted">This is personal and lasts beyond tonight. Whose preference is it?</p>
      <div style="display:grid;gap:8px">${viewersOf(s).map(p => `<button class="btn block" style="justify-content:flex-start" data-act="hideFor" data-pid="${p.id}" data-id="${t.id}">${avatar(p, true)} Hide for ${esc(p.name)}</button>`).join('')}</div>
      <button class="btn link block" data-act="closeSheet">Cancel</button><p class="tiny muted">Undo any time from that person’s profile.</p></div></div>`;
    } else if (sheet.k === 'shortlist') {
      h = `<div class="sheet-bg" data-act="closeSheet"><div class="sheet" role="dialog" aria-modal="true" aria-label="Shortlist" data-stop><div class="bar"><h2 class="grow">Tonight’s shortlist</h2><button class="btn link" data-act="closeSheet">Close</button></div>
      ${s.shortlist.length ? compareGrid(s.shortlist, s, true) : `${duo('wave', W.LINES.emptyShort)}<p class="muted">Swipe right or tap Maybe tonight to save a title here.</p>`}
      ${E.canVote(s) ? '<button class="btn butter block" style="margin-top:14px" data-act="vote">Take a vote</button>' : s.shortlist.length >= 2 ? '' : ''}</div></div>`;
    }
  }
  if (toast) {
    const sp = watsOn() && toast.speaker;
    h += `<div class="toast" role="status">${sp ? W.face(sp.who, sp.face) : ''}<span class="grow">${sp ? `<b style="color:var(--butter)">${esc(sp.line)}</b> ` : ''}${esc(toast.text)}</span>${toast.undo ? '<button data-act="undo">Undo</button>' : ''}
    ${toast.why ? `<div class="why"><span class="tiny" style="width:100%;opacity:.8">Why? Optional, helps tune picks.</span>${['Seen it', 'Not tonight’s mood', 'Too long', 'Not for us'].map(w => `<button data-act="why" data-id="${toast.why}" data-v="${w}">${w}</button>`).join('')}</div>` : ''}</div>`;
  }
  layer.innerHTML = h;
}
function showToast(text, undo, why, speaker) {
  toast = { text, undo, why, speaker }; clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast = null; renderLayer(); }, why ? 9000 : 6000);
  renderLayer();
}

// ---------- render ----------
function render() {
  if (!S().household.servicesConfirmed && U.view !== 'household') U.view = 'household';
  const f = V[U.view] || V.picker;
  app.innerHTML = f();
  renderLayer();
  if (U.view === 'rate' && U.rate?.draft) paintRater(U.rate.draft.rating);
  if (U.view === 'followup' && U.fu) paintRater(U.fu.draft?.rating || null);
  bindSwipes();
  saveUI();
}

// ---------- actions ----------
function act(s, kind, id, extra) {
  // kind: maybe | pass | hide
  const prev = { picks: [...s.picks], shortlist: [...s.shortlist], passed: { ...s.passed }, passCount: s.passCount };
  s.picks = s.picks.filter(x => x !== id);
  if (kind === 'maybe') { s.shortlist.push(id); log(s, 'maybe', id); }
  if (kind === 'pass') { s.passed[id] = ''; s.passCount++; log(s, 'pass', id); }
  if (kind === 'hide') { const p = prof(extra); p.hides[id] = Date.now(); log(s, 'hide', id); }
  store.save(); render(); haptic();
  const t = byId[id].title, n = s.events.length;
  const speaker = kind === 'maybe' ? { who: 'big', face: 'grin', line: W.seedPick(W.LINES.maybe, n) }
    : kind === 'pass' ? { who: 'little', face: 'skeptic', line: W.seedPick(W.LINES.pass, n) }
    : { who: 'little', face: 'flat', line: 'Gone. Forever-ish.' };
  showToast(kind === 'maybe' ? `Saved ${t} for tonight.` : kind === 'pass' ? `Passed on ${t} for tonight.` : `Hidden for ${prof(extra).name}.`, () => {
    Object.assign(s, prev);
    if (kind === 'hide') delete prof(extra).hides[id];
    store.save(); render();
  }, kind === 'pass' ? id : null, speaker);
}

const A = {
  go: d => go(d.v),
  toggle: d => { const sel = U.sel || []; U.sel = sel.includes(d.id) ? sel.filter(x => x !== d.id) : [...sel, d.id]; render(); },
  continue: () => {
    const s = ensureSession(); const order = S().profiles.map(p => p.id).filter(id => U.sel.includes(id));
    if (order.join() !== s.viewers.join()) { s.viewers = order; s.picks = []; }
    store.save(); go('lobby');
  },
  find: () => go('tonight'),
  pref: d => { const s = cur(); s.prefs[d.k] = d.k === 'maxMinutes' ? (d.val ? +d.val : null) : d.val; s.picks = []; store.save(); render(); },
  mood: d => { const s = cur(); const m = s.prefs.moods; s.prefs.moods = m.includes(d.id) ? m.filter(x => x !== d.id) : [...m, d.id]; s.picks = []; store.save(); render(); },
  flag: d => { const s = cur(); s.prefs[d.k] = d.k === 'rentals' ? s.prefs.rentals === false : !s.prefs[d.k]; s.picks = []; store.save(); render(); },
  showPicks: () => { cur().picks = []; store.save(); think(); },
  surprise: () => { const s = cur(); s.prefs = defaultPrefs(); s.surprise = true; s.picks = []; store.save(); think(); },
  fix: () => { const s = cur(); const h = E.zeroMatchHelp(catalog, ctxOf(s)); Object.assign(s.prefs, h.patch); s.picks = []; store.save(); render(); },
  choose: d => { const s = cur(); s.status = 'chosen'; s.chosen = d.id; s.chosenAt = Date.now(); log(s, 'choose', d.id); sheet = null; toast = null; store.save(); go('chosen'); haptic(30); confetti(); },
  maybe: d => act(cur(), 'maybe', d.id),
  pass: d => act(cur(), 'pass', d.id),
  hideFor: d => { sheet = null; act(cur(), 'hide', d.id, d.pid); },
  why: d => { const s = cur(); if (d.id in s.passed) s.passed[d.id] = d.v; store.save(); toast = null; renderLayer(); },
  undo: () => { const u = toast?.undo; toast = null; if (u) u(); else renderLayer(); },
  sheet: d => { sheet = { k: d.k, id: d.id }; renderLayer(); },
  closeSheet: (d, el, e) => { if (e.target.closest('[data-stop]') && el.classList.contains('sheet-bg')) return; sheet = null; renderLayer(); },
  unshort: d => { const s = cur(); s.shortlist = s.shortlist.filter(x => x !== d.id); store.save(); render(); },
  different: () => {
    const s = cur(); const ranked = currentRanked(s);
    const avoidG = new Set(Object.keys(s.passed).map(id => byId[id]?.genres[0]).concat(s.picks.map(id => byId[id]?.genres[0])));
    s.picks = E.pickSet(ranked, 3, { ids: new Set(s.picks), genres: avoidG }).map(r => r.title.id);
    s.recoverAt = s.passCount; store.save(); render(); window.scrollTo(0, 0);
  },
  dismissRecover: () => { const s = cur(); s.recoverAt = s.passCount; store.save(); render(); },
  trailer: (d, el, e) => { const s = cur(); if (s) { log(s, 'trailer', d.id); U.scroll = window.scrollY; store.save(); saveUI(); } return 'follow'; },
  provider: d => { const s = cur(); if (s) { log(s, 'provider', d.id); store.save(); } return 'follow'; },
  vote: () => { const s = cur(); s.votes = {}; sheet = null; U.vote = { i: 0, stage: 'handoff' }; store.save(); go('vote'); },
  voteReady: () => { U.vote.stage = 'choose'; go('vote'); },
  voteFor: d => {
    const s = cur(); s.votes[s.viewers[U.vote.i]] = d.id || null; store.save();
    U.vote = U.vote.i + 1 < s.viewers.length ? { i: U.vote.i + 1, stage: 'handoff' } : { i: 0, stage: 'reveal' };
    go('vote');
  },
  changeMind: () => { const s = cur(); s.status = 'open'; log(s, 'unchoose', s.chosen); s.chosen = null; s.chosenAt = null; store.save(); go('picks'); },
  startOver: () => startOver(),
  fuYes: d => { const s = S().sessions.find(x => x.id === d.sid); s.followup = s.followup || {}; U.fu = { sid: d.sid, i: 0, draft: {} }; go('followup'); },
  fuNo: d => { const s = S().sessions.find(x => x.id === d.sid); s.watched = false; store.save(); render(); },
  again: d => { U.fu.draft = { ...U.fu.draft, again: d.v }; render(); },
  fuSave: () => {
    const F = U.fu, s = S().sessions.find(x => x.id === F.sid), pid = s.viewers[F.i], p = prof(pid);
    s.followup[pid] = { again: F.draft.again || null, rating: F.draft.rating || null };
    if (F.draft.rating && p) p.opinions[s.chosen] = { ...(p.opinions[s.chosen] || {}), rating: F.draft.rating, seen: true, updatedAt: Date.now() };
    A.fuSkip(true);
  },
  fuSkip: saved => {
    const F = U.fu, s = S().sessions.find(x => x.id === F.sid);
    s.watched = true; F.i++; F.draft = {};
    store.save();
    if (F.i >= s.viewers.length) { U.fu = null; go('picker'); showToast(saved === true ? 'Thanks. Ratings saved.' : 'Marked as watched.'); } else go('followup');
  },
  // rating
  startRate: d => startRate(d.pid, d.ret),
  stop: d => setRating(+d.v),
  willing: d => { const D = U.rate.draft; D.willing = D.willing === d.v ? null : d.v; if (D.willing !== 'pass') D.reason = null; render(); },
  wreason: d => { const D = U.rate.draft; D.reason = D.reason === d.v ? null : d.v; render(); },
  rateSave: () => {
    const R = U.rate, p = prof(R.pid), id = R.queue[R.i], D = R.draft;
    if (!D.rating && !D.willing) return;
    R.hist.push({ id, prev: p.opinions[id] ? { ...p.opinions[id] } : null });
    const o = { ...(p.opinions[id] || {}), rating: D.rating, willing: D.willing, reason: D.reason, updatedAt: Date.now() };
    if (D.rating) o.seen = true; else if (o.seen === false) delete o.seen;
    for (const k of ['rating', 'willing', 'reason']) if (o[k] == null) delete o[k];
    p.opinions[id] = o; R.count++; nextRate();
  },
  rateUnseen: () => {
    const R = U.rate, p = prof(R.pid), id = R.queue[R.i];
    R.hist.push({ id, prev: p.opinions[id] ? { ...p.opinions[id] } : null });
    p.opinions[id] = { seen: false, updatedAt: Date.now() }; nextRate();
  },
  rateUndo: () => {
    const R = U.rate, p = prof(R.pid), h = R.hist.pop(); if (!h) return;
    if (h.prev) p.opinions[h.id] = h.prev; else delete p.opinions[h.id];
    R.i = R.queue.indexOf(h.id); R.count = Math.max(0, R.count - 1); R.draft = draftFor(p, h.id);
    store.save(); render();
  },
  rateMore: () => {
    const R = U.rate, p = prof(R.pid);
    const batch = E.onboardingBatch(p, catalog, { year: YEAR, shown: new Set(R.shown) }).map(t => t.id);
    if (!batch.length) { showToast('That’s every title in the pilot catalog. Search for a favorite instead.'); return; }
    R.queue = R.queue.slice(0, R.i).concat(batch); R.shown.push(...batch); R.draft = draftFor(p, R.queue[R.i]); render();
  },
  rateAdd: d => { const R = U.rate; R.queue.splice(R.i, 0, d.id); R.shown.push(d.id); R.draft = draftFor(prof(R.pid), d.id); U.q = ''; render(); window.scrollTo(0, 0); },
  rateDone: () => {
    const R = U.rate;
    if (R && !R.single && R.count) { S().setupLog.push({ pid: R.pid, ms: Date.now() - R.startedAt, count: R.count, at: Date.now() }); store.save(); }
    const ret = R?.ret || 'picker'; U.rate = null; U.q = '';
    if (ret === 'profile') go('profile'); else go(ret);
  },
  editRating: d => startRate(U.pid, 'profile', [d.id]),
  removeOp: d => { const p = prof(U.pid); const prev = p.opinions[d.id]; delete p.opinions[d.id]; store.save(); render(); showToast('Removed.', () => { p.opinions[d.id] = prev; store.save(); render(); }); },
  unhide: d => { delete prof(U.pid).hides[d.id]; store.save(); render(); },
  openProfile: d => go('profile', { pid: d.pid }),
  addProfile: () => {
    const id = 'p' + Date.now().toString(36);
    S().profiles.push({ id, name: 'New viewer', color: S().profiles.length % COLORS.length, starting: {}, opinions: {}, hides: {}, limits: { movie: null, tv: null }, createdAt: Date.now() });
    store.save(); go('profile', { pid: id });
  },
  color: d => { prof(U.pid).color = +d.v; store.save(); render(); },
  startPref: d => { const st = prof(U.pid).starting; const a = st[d.k] || []; st[d.k] = a.includes(d.v) ? a.filter(x => x !== d.v) : [...a, d.v]; store.save(); render(); },
  delProfile: () => {
    const p = prof(U.pid);
    if (armed !== 'del:' + p.id) { armed = 'del:' + p.id; render(); return; }
    armed = null; S().profiles = S().profiles.filter(x => x.id !== p.id); U.sel = (U.sel || []).filter(x => x !== p.id); store.save(); go('profiles');
  },
  ceiling: d => { S().household.rentals.ceiling = +d.v; store.save(); render(); },
  confirmServices: () => { S().household.servicesConfirmed = true; store.save(); go('picker'); },
  copyData: async () => {
    try { await navigator.clipboard.writeText(JSON.stringify(S(), null, 2)); showToast('Copied. Paste it anywhere to keep a backup.'); }
    catch { showToast('Your browser blocked copying here.'); }
  },
  reset: () => { if (armed !== 'reset') { armed = 'reset'; render(); return; } armed = null; store.replace(defaultState()); U = { view: 'household', sel: [] }; render(); },
};

// A short "Hmm. Hmmmm." while picks load. Skipped with reduced motion or with the Wats turned off.
function think() {
  if (!watsOn() || calm()) { go('picks'); return; }
  U.thinking = true; go('picks');
  setTimeout(() => { U.thinking = false; if (U.view === 'picks') render(); }, 750);
}

function setRating(v) {
  const D = U.view === 'followup' ? (U.fu.draft ||= {}) : U.rate.draft;
  D.rating = v; paintRater(v);
  if (U.view === 'followup') { const b = document.getElementById('rsave'); if (b) b.disabled = false; }
}
function nextRate() {
  const R = U.rate; R.i++; R.draft = draftFor(prof(R.pid), R.queue[R.i]);
  store.save();
  if (R.single) { A.rateDone(); return; }
  render(); window.scrollTo(0, 0);
}

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  if (armed && !['delProfile', 'reset'].includes(el.dataset.act)) armed = null;
  const fn = A[el.dataset.act]; if (!fn) return;
  if (el.dataset.act === 'closeSheet' && el.classList.contains('sheet-bg') && e.target !== el) return;
  const r = fn(el.dataset, el, e);
  if (r !== 'follow' && el.tagName !== 'A') e.preventDefault();
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'rg') { setRating(+el.value); return; }
  if (el.dataset.on === 'search') { U.q = el.value; const ul = document.getElementById('qr'); if (ul) ul.innerHTML = searchResults(prof(U.rate.pid)); }
});
document.addEventListener('pointerdown', e => { if (e.target.id === 'rg' && e.target.classList.contains('untouched')) setRating(+e.target.value); });
document.addEventListener('change', e => {
  const el = e.target, on = el.dataset.on; const h = S().household;
  if (on === 'pname') { prof(U.pid).name = el.value.trim() || 'Viewer'; store.save(); render(); }
  if (on === 'limit') { prof(U.pid).limits[el.dataset.k] = el.value || null; store.save(); }
  if (on === 'svc') { const k = el.dataset.kind; h[k] = el.checked ? [...new Set([...h[k], el.dataset.id])] : h[k].filter(x => x !== el.dataset.id); store.save(); }
  if (on === 'rentals') { h.rentals.enabled = el.checked; store.save(); render(); }
  if (on === 'wats') { h.wats = el.checked; store.save(); render(); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && U.view === 'rate' && !['INPUT', 'TEXTAREA', 'BUTTON', 'A'].includes(e.target.tagName || '') ) A.rateSave();
  if (e.key === 'Enter' && U.view === 'rate' && e.target.id === 'rg') A.rateSave();
  if (e.key === 'Escape' && sheet) { sheet = null; renderLayer(); }
});
window.addEventListener('pagehide', () => { U.scroll = window.scrollY; saveUI(); });

function bindSwipes() {
  document.querySelectorAll('.card[data-swipe]').forEach(c => {
    let x0 = 0, y0 = 0, dx = 0, on = false, drag = false;
    const hint = (cls, o) => { const h = c.querySelector('.swipe-hint.' + cls); if (h) h.style.opacity = o; };
    c.addEventListener('pointerdown', e => { if (e.target.closest('button,a,input')) return; on = true; drag = false; x0 = e.clientX; y0 = e.clientY; dx = 0; });
    c.addEventListener('pointermove', e => {
      if (!on) return; dx = e.clientX - x0; const dy = e.clientY - y0;
      if (!drag && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) { drag = true; c.classList.add('drag'); try { c.setPointerCapture(e.pointerId); } catch { /* ignore */ } }
      if (drag) { c.style.transform = `translateX(${dx}px) rotate(${dx / 40}deg)`; hint('r', Math.max(0, dx / 90)); hint('l', Math.max(0, -dx / 90)); }
    });
    const end = () => {
      if (!on) return; on = false; c.classList.remove('drag');
      if (drag && Math.abs(dx) > 90) { c.style.transform = `translateX(${dx > 0 ? 120 : -120}%)`; c.style.opacity = 0; const id = c.dataset.swipe; setTimeout(() => act(cur(), dx > 0 ? 'maybe' : 'pass', id), 160); }
      else { c.style.transform = ''; hint('r', 0); hint('l', 0); }
    };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
  });
}

// ---------- boot ----------
U.thinking = false;
fetch('./catalog.json').then(r => r.json()).then(j => {
  meta = j; catalog = j.titles; byId = Object.fromEntries(catalog.map(t => [t.id, t]));
  ready = true; render();
  if (U.scroll) { requestAnimationFrame(() => window.scrollTo(0, U.scroll)); U.scroll = 0; }
}).catch(() => { app.innerHTML = `${brand}<h1>Uh oh.</h1><p>The movie catalog didn’t load. Check the connection and reload.</p>`; });
}
