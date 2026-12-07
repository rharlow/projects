#!/usr/bin/env node
// Weekly catalog refresh (proposed: Thursday morning ET).
// Usage: TMDB_TOKEN=... node scripts/refresh.mjs [--dry-run]
// Needs a TMDB API read access token. IMDb ratings come from IMDb's non-commercial datasets;
// confirm their terms fit how you deploy before using them beyond the private pilot.
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { mergeCatalog } from './refresh-lib.js';

const FILE = new URL('../catalog.json', import.meta.url);
const TOKEN = process.env.TMDB_TOKEN;
const API = 'https://api.themoviedb.org/3';
// TMDB provider ids (US). Verify during integration: provider ids change when services rebrand.
const PROVIDERS = { 8: 'netflix', 9: 'prime', 119: 'prime', 337: 'disney', 15: 'hulu', 1899: 'max', 384: 'max', 350: 'apple', 2: 'apple', 386: 'peacock', 387: 'peacock', 531: 'paramount', 43: 'starz', 34: 'mgm', 526: 'amc' };
const GENRES = { 28: 'action', 12: 'adventure', 16: 'animation', 35: 'comedy', 80: 'thriller', 18: 'drama', 10751: 'family', 14: 'fantasy', 9648: 'mystery', 10749: 'romance', 878: 'scifi', 53: 'thriller', 10402: 'musical', 10759: 'adventure', 10765: 'scifi', 10762: 'family', 10764: 'reality' };

async function tmdb(path, params = {}) {
  const u = new URL(API + path);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  for (let attempt = 0; attempt < 4; attempt++) {
    const r = await fetch(u, { headers: { Authorization: `Bearer ${TOKEN}`, accept: 'application/json' } });
    if (r.ok) return r.json();
    if (r.status !== 429 && r.status < 500) throw new Error(`${path}: HTTP ${r.status}`);
    await new Promise(res => setTimeout(res, 1000 * 2 ** attempt));
  }
  throw new Error(`${path}: retries exhausted`);
}

function offersFrom(us) {
  if (!us) return [];
  const out = [];
  for (const [kind, type] of [['flatrate', 'sub'], ['rent', 'rent'], ['buy', 'buy']]) {
    for (const p of us[kind] || []) {
      const service = PROVIDERS[p.provider_id];
      // TMDB does not publish prices, so rentals carry price null and stay out of picks until a price is known.
      if (service && !out.some(o => o.service === service && o.type === type)) out.push({ service, type, ...(type === 'sub' ? {} : { price: null }) });
    }
  }
  return out;
}

async function details(type, id) {
  const kind = type === 'series' ? 'tv' : 'movie';
  const d = await tmdb(`/${kind}/${id}`, { append_to_response: kind === 'tv' ? 'content_ratings,external_ids,watch/providers' : 'release_dates,external_ids,watch/providers' });
  const us = d['watch/providers']?.results?.US;
  const cert = kind === 'tv'
    ? d.content_ratings?.results?.find(r => r.iso_3166_1 === 'US')?.rating || null
    : d.release_dates?.results?.find(r => r.iso_3166_1 === 'US')?.release_dates?.find(x => x.certification)?.certification || null;
  return {
    title: d.title || d.name, year: +(d.release_date || d.first_air_date || '0').slice(0, 4), type,
    runtime: kind === 'tv' ? (d.episode_run_time?.[0] ?? d.last_episode_to_air?.runtime ?? null) : (d.runtime || null),
    cert, premise: d.overview || null,
    genres: [...new Set((d.genres || []).map(g => GENRES[g.id]).filter(Boolean))],
    pop: Math.min(100, Math.round(Math.log10(1 + (d.vote_count || 0)) * 20)),
    releaseDate: d.release_date || d.first_air_date || null,
    ids: { tmdb: `${kind}/${id}`, imdb: d.external_ids?.imdb_id || null },
    offers: offersFrom(us), watchLink: us?.link || null,
  };
}

async function resolveId(t) {
  if (t.ids?.tmdb) return t.ids.tmdb.split('/')[1];
  const kind = t.type === 'series' ? 'tv' : 'movie';
  const r = await tmdb(`/search/${kind}`, { query: t.title, [kind === 'tv' ? 'first_air_date_year' : 'year']: t.year });
  return r.results?.[0]?.id ?? null;
}

async function runTmdb(catalog) {
  const titles = [];
  for (const t of catalog.titles) {
    const id = await resolveId(t);
    if (id) titles.push({ ...(await details(t.type, id)), title: t.title, year: t.year, type: t.type, premise: null });
  }
  return titles;
}

async function runDiscovery() {
  const found = [];
  const lists = [['/trending/movie/week', 'movie'], ['/trending/tv/week', 'series'], ['/movie/upcoming', 'movie'], ['/tv/on_the_air', 'series']];
  for (const [path, type] of lists) {
    const r = await tmdb(path, { region: 'US' });
    for (const x of (r.results || []).slice(0, 15)) found.push(await details(type, x.id));
  }
  return found;
}

async function runImdb(catalog) {
  const r = await fetch('https://datasets.imdbws.com/title.ratings.tsv.gz');
  if (!r.ok) throw new Error(`IMDb dataset: HTTP ${r.status}`);
  const rows = gunzipSync(Buffer.from(await r.arrayBuffer())).toString('utf8').split('\n');
  const want = new Map(catalog.titles.filter(t => t.ids?.imdb).map(t => [t.ids.imdb, t]));
  const out = [];
  for (const line of rows) {
    const [id, avg, votes] = line.split('\t');
    const t = want.get(id);
    if (t) out.push({ title: t.title, year: t.year, type: t.type, ids: t.ids, scores: [{ source: 'IMDb', value: +avg, scale: 10, votes: +votes }] });
  }
  return out;
}

async function attempt(fn) { try { return { ok: true, titles: await fn() }; } catch (e) { return { ok: false, error: e.message }; } }

if (!TOKEN) { console.error('Set TMDB_TOKEN to a TMDB API read access token.'); process.exit(1); }
const prev = JSON.parse(readFileSync(FILE, 'utf8'));
const runs = { tmdb: await attempt(() => runTmdb(prev)), discovery: await attempt(runDiscovery) };
const mid = mergeCatalog(prev, runs);
runs.imdb = await attempt(() => runImdb(mid));
const next = mergeCatalog(mid, { imdb: runs.imdb });
next.failed = [...mid.failed, ...next.failed];
next.source = 'TMDB metadata and US watch providers (powered by JustWatch); IMDb ratings from IMDb non-commercial datasets.';
for (const [k, v] of Object.entries(runs)) console.log(`${k}: ${v.ok ? `${v.titles.length} records` : `FAILED ${v.error}`}`);
if (process.argv.includes('--dry-run')) console.log(`${next.titles.length} titles, ${next.titles.filter(t => t.stale).length} stale (dry run, not written)`);
else { writeFileSync(FILE, JSON.stringify(next, null, 1) + '\n'); console.log(`Wrote ${next.titles.length} titles.`); }
if (next.failed.length) process.exitCode = 2; // so a scheduler retries the failed source
