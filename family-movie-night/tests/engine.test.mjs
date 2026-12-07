import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as E from '../engine.js';

const catalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url))).titles;
const household = { services: E.SERVICES.map(s => s.id), addons: [], rentals: { enabled: false, ceiling: 0 } };

// The family's own test movies from the PRD.
const mk = (id, name, opinions) => ({ id, name, opinions, hides: {}, limits: {}, starting: {} });
const rick = mk('rick', 'Rick', { 'hunger-games': { rating: 3 }, et: { willing: 'first', seen: true }, 'romancing-the-stone': { rating: 3 } });
const wife = mk('wife', 'Wife', { 'hunger-games': { rating: 3 }, et: { willing: 'yes', seen: true }, 'romancing-the-stone': { rating: 3 } });
const daughter = mk('daughter', 'Daughter', { 'hunger-games': { rating: 3 }, et: { willing: 'pass', reason: 'old' }, 'romancing-the-stone': { rating: 3 } });
const son = mk('son', 'Son', { 'hunger-games': { rating: 3 }, et: { willing: 'pass', reason: 'old' }, 'romancing-the-stone': { rating: 1 } });
const three = ['hunger-games', 'et', 'romancing-the-stone'];
const testCatalog = catalog.filter(t => three.includes(t.id));
const prefs = { format: 'either', rewatch: true, moods: [], maxMinutes: null };
const order = viewers => E.rankTitles(testCatalog, { viewers, household, prefs }).map(r => r.title.id);
const item = (viewers, id) => E.rankTitles(testCatalog, { viewers, household, prefs }).find(r => r.title.id === id);

test('all four: The Hunger Games has the strongest agreement', () => {
  assert.equal(order([rick, wife, daughter, son])[0], 'hunger-games');
});

test("parents: E.T. is viable and its reason reflects Rick's enthusiasm and his wife's willingness", () => {
  const o = order([rick, wife]);
  assert.ok(o.indexOf('et') <= 1, o.join());
  const r = item([rick, wife], 'et').reason;
  assert.match(r, /Rick would pick it first/);
  assert.match(r, /Wife is happy to watch it/);
  assert.ok(item([rick, wife], 'romancing-the-stone').floor >= 3.5, 'both parents like Romancing the Stone');
});

test('parents and daughter: Romancing the Stone ranks above E.T.; son has no bearing', () => {
  const o = order([rick, wife, daughter]);
  assert.ok(o.indexOf('romancing-the-stone') < o.indexOf('et'), o.join());
});

test('son joins the trio: group fit for Romancing the Stone falls, others stay positive', () => {
  const trio = item([rick, wife, daughter], 'romancing-the-stone');
  const four = item([rick, wife, daughter, son], 'romancing-the-stone');
  assert.ok(four.floor < trio.floor);
  for (const v of ['rick', 'wife', 'daughter']) assert.ok(four.fits[v].fit >= 3.5);
});

test('4,4,4,4 beats 5,5,5,1', () => {
  const a = { title: { pop: 0 }, floor: 4, avg: 4 }, b = { title: { pop: 0 }, floor: 1, avg: 4 };
  assert.ok(E.compare(a, b) < 0);
});

test('an unrated profile is an unknown, never a 1', () => {
  const blank = mk('guest', 'Guest', {});
  const r = item([rick, blank], 'hunger-games');
  assert.equal(r.fits.guest.conf, 'unknown');
  assert.equal(E.effective(r.fits.guest), 3);
});

test('haven\'t seen it and skips contribute no opinion', () => {
  const p = mk('p', 'P', { 'the-martian': { seen: false } });
  const byId = Object.fromEntries(catalog.map(t => [t.id, t]));
  assert.deepEqual(E.tasteModel(p, byId), {});
});

test('willingness to pass for age does not teach a genre dislike', () => {
  const byId = Object.fromEntries(catalog.map(t => [t.id, t]));
  const m = E.tasteModel(daughter, byId);
  assert.ok(!m['g:family'], 'E.T. pass taught nothing about family films');
});

test('series fit by one episode runtime; unknown runtime is ineligible with a hard limit', () => {
  const ctx = { viewers: [rick], household, prefs: { maxMinutes: 60, format: 'either', rewatch: true } };
  assert.ok(E.eligibility(catalog.find(t => t.id === 'ted-lasso'), ctx).ok);
  assert.equal(E.eligibility({ ...catalog.find(t => t.id === 'gravity'), runtime: null }, ctx).why, 'runtime-unknown');
});

test('strictest content limit among tonight\'s viewers applies', () => {
  const kid = { ...son, limits: { movie: 'PG' } };
  const ctx = { viewers: [rick, kid], household, prefs: { rewatch: true } };
  assert.equal(E.eligibility(catalog.find(t => t.id === 'endgame'), ctx).why, 'content');
  assert.ok(E.eligibility(catalog.find(t => t.id === 'endgame'), { ...ctx, viewers: [rick] }).ok);
});

test('personal hides follow the viewer; rentals need opt-in and respect the ceiling', () => {
  const hider = { ...rick, hides: { gravity: 1 } };
  const g = catalog.find(t => t.id === 'gravity');
  assert.equal(E.eligibility(g, { viewers: [hider, wife], household, prefs: { rewatch: true } }).why, 'hidden');
  const w = catalog.find(t => t.id === 'wonder');
  assert.equal(E.eligibility(w, { viewers: [rick], household, prefs: {} }).why, 'unavailable');
  const hh = { ...household, rentals: { enabled: true, ceiling: 4 } };
  assert.equal(E.eligibility(w, { viewers: [rick], household: hh, prefs: {} }).offer.type, 'rent');
  assert.equal(E.eligibility(w, { viewers: [rick], household: { ...hh, rentals: { enabled: true, ceiling: 2.99 } }, prefs: {} }).why, 'unavailable');
});

test('zero matches explains the constraint and offers a specific adjustment', () => {
  const ctx = { viewers: [rick], household, prefs: { maxMinutes: 60, moods: ['drama'], format: 'movie' } };
  const h = E.zeroMatchHelp(catalog, ctx);
  assert.match(h.msg, /60 minutes/);
  assert.equal(h.patch.maxMinutes, 120);
});

test('a couple can get a comedy under 90 minutes', () => {
  const ctx = { viewers: [rick, wife], household, prefs: { maxMinutes: 90, moods: ['funny'], format: 'either' } };
  const r = E.rankTitles(catalog, ctx);
  assert.ok(r.length >= 1);
  assert.ok(r.every(x => x.title.runtime <= 90 && x.title.genres.includes('comedy')));
});

test('sparse profiles get a plain, honest reason with no percentages', () => {
  const a = mk('a', 'A', {}), b = mk('b', 'B', {});
  const r = E.rankTitles(catalog, { viewers: [a, b], household, prefs: { maxMinutes: 90, moods: ['funny'] } })[0];
  assert.match(r.reason, /minute .* on .*one of your services/);
  assert.doesNotMatch(r.reason, /%/);
});

test('shared taste is claimed only when both profiles support it', () => {
  const a = mk('a', 'Ann', { 'knives-out': { rating: 5 }, 'murder-mystery': { rating: 4 } });
  const b = mk('b', 'Bo', { 'knives-out': { rating: 4 }, 'game-night': { rating: 4 } });
  const c = mk('c', 'Cy', {});
  const ctx = { viewers: [a, b], household, prefs: { maxMinutes: 150 } };
  const glass = E.rankTitles(catalog, ctx).find(r => r.title.id === 'glass-onion');
  assert.match(glass.reason, /^You both liked/);
  const solo = E.rankTitles(catalog, { ...ctx, viewers: [a, c] }).find(r => r.title.id === 'glass-onion');
  assert.doesNotMatch(solo.reason, /both/);
});

test('onboarding batch: favorites first, 10 titles, 20-year window, varied franchises', () => {
  const p = { id: 'd', opinions: {}, starting: { genres: ['adventure', 'fantasy'], tags: ['ya'], examples: ['hp1'] } };
  const b = E.onboardingBatch(p, catalog, { year: 2026 });
  assert.equal(b.length, 10);
  assert.equal(b[0].id, 'hp1');
  assert.ok(b.slice(1).every(t => t.year >= 2006));
  const fr = b.map(t => t.franchise).filter(Boolean);
  assert.equal(new Set(fr).size, fr.length);
  const more = E.onboardingBatch(p, catalog, { year: 2026, shown: new Set(b.map(t => t.id)) });
  assert.ok(more.every(t => !b.includes(t)));
});

test('pick set holds back near-duplicates', () => {
  const ctx = { viewers: [mk('s', 'Son', { 'iron-man': { rating: 5 }, guardians: { rating: 5 }, 'thor-ragnarok': { rating: 4 } })], household, prefs: { rewatch: false } };
  const picks = E.pickSet(E.rankTitles(catalog, ctx));
  const fr = picks.map(p => p.title.franchise).filter(Boolean);
  assert.ok(fr.filter(f => f === 'mcu').length <= 2, picks.map(p => p.title.id).join());
});

test('votes tally with abstentions and ties', () => {
  assert.deepEqual(E.tallyVotes({ a: 'x', b: 'y', c: null }, ['x', 'y']).leaders, ['x', 'y']);
  assert.equal(E.tallyVotes({ a: 'x', b: 'x', c: 'y' }, ['x', 'y']).tie, false);
  assert.ok(E.canVote({ viewers: ['a', 'b'], shortlist: ['x', 'y'] }));
  assert.ok(!E.canVote({ viewers: ['a'], shortlist: ['x', 'y'] }));
});
