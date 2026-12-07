import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeCatalog } from '../scripts/refresh-lib.js';
import { eligibility } from '../engine.js';

const DAY = 86400000;
const T0 = Date.parse('2026-12-10T12:00:00Z');
const base = () => ({ titles: [
  { id: 'dune', title: 'Dune', year: 2021, type: 'movie', genres: ['scifi'], offers: [{ service: 'max', type: 'sub' }] },
  { id: 'dune-1984', title: 'Dune', year: 1984, type: 'movie', genres: ['scifi'], offers: [] },
] });
const hh = { services: ['max', 'netflix'], rentals: { enabled: false } };

test('re-running a refresh updates records instead of duplicating them', () => {
  const run = { tmdb: { ok: true, titles: [{ title: 'Dune', year: 2021, type: 'movie', ids: { tmdb: 'movie/438631' }, offers: [{ service: 'netflix', type: 'sub' }] }] } };
  const once = mergeCatalog(base(), run, T0);
  const twice = mergeCatalog(once, run, T0 + DAY);
  assert.equal(twice.titles.length, 2);
  assert.deepEqual(twice.titles[0].offers, [{ service: 'netflix', type: 'sub' }]);
  assert.equal(twice.titles[1].ids, undefined, 'the 1984 remake is untouched');
});

test('expired offers are removed; subscription and rental stay distinct', () => {
  const run = { tmdb: { ok: true, titles: [{ title: 'Dune', year: 2021, type: 'movie', offers: [
    { service: 'max', type: 'sub', expires: '2026-12-01' }, { service: 'apple', type: 'rent', price: null }] }] } };
  const c = mergeCatalog(base(), run, T0);
  assert.deepEqual(c.titles[0].offers.map(o => o.type), ['rent']);
});

test('a failed feed keeps prior records, logs the failure, and stale offers are withheld', () => {
  const ok = mergeCatalog(base(), { tmdb: { ok: true, titles: [{ title: 'Dune', year: 2021, type: 'movie', offers: [{ service: 'max', type: 'sub' }] }] } }, T0);
  const failed = mergeCatalog(ok, { tmdb: { ok: false, error: 'HTTP 503' } }, T0 + 10 * DAY);
  assert.equal(failed.failed[0].source, 'tmdb');
  assert.equal(failed.sourceChecks.tmdb, ok.sourceChecks.tmdb, 'keeps the last successful check time');
  const dune = failed.titles[0];
  assert.equal(dune.offers.length, 1);
  assert.equal(dune.stale, true);
  assert.equal(eligibility(dune, { viewers: [], household: hh, prefs: { rewatch: true } }).why, 'stale');
});

test('a missing score leaves the field empty and does not block a new release', () => {
  const c = mergeCatalog(base(), {
    discovery: { ok: true, titles: [{ title: 'New Thing', year: 2026, type: 'series', runtime: 45, cert: 'TV-PG', genres: ['comedy'], ids: { tmdb: 'tv/1' }, offers: [{ service: 'netflix', type: 'sub' }] }] },
    imdb: { ok: true, titles: [{ title: 'Dune', year: 2021, type: 'movie', scores: [{ source: 'IMDb', value: 8.0, scale: 10, votes: 900000 }] }] },
  }, T0);
  const nt = c.titles.find(t => t.title === 'New Thing');
  assert.equal(nt.scores, undefined);
  assert.ok(eligibility(nt, { viewers: [], household: hh, prefs: {} }).ok);
  assert.equal(c.titles[0].scores[0].source, 'IMDb');
});

test('a postponed premiere stays upcoming until availability is confirmed', () => {
  const c = mergeCatalog(base(), { discovery: { ok: true, titles: [{ title: 'Big Sequel', year: 2027, type: 'movie', releaseDate: '2027-03-01', ids: { tmdb: 'movie/9' }, offers: [] }] } }, T0);
  assert.equal(c.titles.find(t => t.title === 'Big Sequel').status, 'upcoming');
  const later = mergeCatalog(c, { tmdb: { ok: true, titles: [{ title: 'Big Sequel', year: 2027, type: 'movie', ids: { tmdb: 'movie/9' }, offers: [{ service: 'max', type: 'sub' }] }] } }, T0 + 90 * DAY);
  assert.equal(later.titles.find(t => t.title === 'Big Sequel').status, undefined);
});
