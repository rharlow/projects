// Pure merge rules for the weekly catalog refresh. No network here, so the rules are testable.
export const STALE_DAYS = 8;
const DAY = 86400000;

const keyOf = t => t.ids?.tmdb || `${t.type}:${t.title.toLowerCase()}:${t.year}`;

/**
 * prev: catalog object. runs: { [source]: { ok, error?, titles?: [{...fields, ids, offers?, scores?}] } }.
 * Sources: 'tmdb' (metadata and US watch offers), 'imdb' (ratings), 'discovery' (new and upcoming candidates).
 */
export function mergeCatalog(prev, runs, now = Date.now()) {
  const out = structuredClone(prev);
  out.sourceChecks ||= {};
  out.failed = [];
  const index = new Map(out.titles.map(t => [keyOf(t), t]));
  const byOldKey = new Map(out.titles.map(t => [`${t.type}:${t.title.toLowerCase()}:${t.year}`, t]));

  for (const [src, run] of Object.entries(runs)) {
    if (!run?.ok) { out.failed.push({ source: src, error: String(run?.error || 'failed'), at: new Date(now).toISOString() }); continue; }
    out.sourceChecks[src] = new Date(now).toISOString();
    for (const inc of run.titles || []) {
      // Stable ids first; title+year+type distinguishes remakes and movie/series pairs that share a name.
      let t = index.get(keyOf(inc)) || byOldKey.get(`${inc.type}:${inc.title?.toLowerCase()}:${inc.year}`);
      if (!t) {
        if (src === 'imdb') continue; // ratings never create titles
        t = { id: slug(inc), genres: [], tags: [], offers: [], pop: 50, ...inc, offers: [] };
        out.titles.push(t);
      }
      const { offers, scores, ids, ...fields } = inc;
      for (const [k, v] of Object.entries(fields)) if (v != null && !(k === 'premise' && t.premise)) t[k] = v;
      if (ids) t.ids = { ...(t.ids || {}), ...ids };
      if (offers) { t.offers = offers.filter(o => !o.expires || Date.parse(o.expires) > now); t.offersCheckedAt = new Date(now).toISOString(); }
      if (scores) for (const s of scores) { t.scores = (t.scores || []).filter(x => x.source !== s.source).concat({ ...s, checkedAt: new Date(now).toISOString() }); }
      index.set(keyOf(t), t);
    }
  }

  for (const t of out.titles) {
    const checked = t.offersCheckedAt ? Date.parse(t.offersCheckedAt) : null;
    t.stale = checked != null && now - checked > STALE_DAYS * DAY;
    if (t.stale) continue;
    // A postponed premiere stays upcoming until an offer is confirmed.
    if (t.offers?.length) { if (t.status === 'upcoming') delete t.status; }
    else if (t.releaseDate || t.status === 'upcoming') t.status = 'upcoming';
  }
  out.checkedAt = new Date(now).toISOString().slice(0, 10);
  out.verified = !!out.sourceChecks.tmdb;
  return out;
}

export function slug(t) {
  return `${t.title}`.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + (t.type === 'series' ? '-tv' : '') + `-${t.year}`;
}
