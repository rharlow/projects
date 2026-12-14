# WaTWaT (What To Watch Tonight)

A mobile-first web app that answers one question quickly: what can the people on this couch happily watch tonight? Built from the Family Movie Night PRD (Dec 6, 2026).

## What's here

| File | Role |
|---|---|
| `index.html` | Shell and styles. No build step. |
| `app.js` | Screens: who's watching, tonight's preferences, picks, shortlist, vote, decision, follow-up, rating, profiles, services, pilot log. |
| `wats.js` | Wat & Wat, the mascots: inline SVG poses, the popcorn-bucket rating scene, and every line they say. Turn them off under Streaming services. |
| `engine.js` | Pure recommendation logic: eligibility, per-viewer taste, group ranking, explanations, zero-match help, onboarding batches, vote tally. |
| `store.js` | Saves to the Claude artifact database when hosted there, with this device's storage as cache and fallback. |
| `catalog.json` | 91-title curated US starter catalog. Streaming offers were entered by hand and show as **unverified** until the refresh runs. |
| `scripts/refresh.mjs` | Weekly refresh from TMDB (metadata and US watch providers, powered by JustWatch) and IMDb's ratings dataset. |
| `scripts/refresh-lib.js` | Merge rules for the refresh: stable ids, expired offers, failed feeds, stale flags, upcoming titles. |

## How it picks

1. **Eligibility:** available now on a confirmed service (rentals only with opt-in and under the price ceiling), format, time limit (series by one episode; unknown runtime is out under a limit), the strictest content limit in the room, personal hides, rewatch setting, mood, and anything passed or saved this session. Stale availability is withheld.
2. **Each viewer:** an explicit opinion about a title wins. Otherwise, a taste estimate from genres, tone and theme tags, and franchises of rated titles, shrunk toward neutral until there are repeated signals. Unrated means unknown, never a 1. Willingness to watch is stored apart from enjoyment and never trains taste.
3. **Group:** rank by the weakest well-supported fit, then the average, then popularity. 4,4,4,4 beats 5,5,5,1. Near-duplicates are held back when a similar alternative exists.
4. **Reason:** one sentence grounded in the profiles. "You both liked..." appears only when both profiles support it. No match percentages.

## Run it

```bash
npm test
```

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000 on a phone-sized window.

## Refresh the catalog

```bash
TMDB_TOKEN=your_read_access_token node scripts/refresh.mjs --dry-run
```

Drop `--dry-run` to write `catalog.json`, then republish. Exit code 2 means a source failed; prior records were kept, so rerun to retry.

## Not built yet (by design or blocked)

- **Live availability:** the refresh script is written and its merge rules are tested, but it hasn't run against TMDB (needs a token). Provider ids and series coverage need checking during that first run. TMDB doesn't publish rental prices, so rentals from the refresh stay out of picks until a price is known.
- **Individual-device voting:** the PRD defers it. Voting is pass-the-phone.
- **Rotten Tomatoes and Metacritic scores:** links only, pending licensing.
- **Open questions in the PRD** (content limits, rewatch visibility, rentals, hide scope, series behavior) are handled with conservative defaults that are editable in the app.
