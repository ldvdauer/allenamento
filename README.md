# Allenamento

Offline PWA to plan and log climbing training: calendar, training days with one timer per exercise, tests and maxes,
analytics. No backend and no account: data lives on the device, with backup to a file or
automatically to a private GitHub repository.

App: https://ldvdauer.github.io/allenamento/ · User guide: [GUIDE.md](GUIDE.md)

The interface is in English only; code comments and test descriptions are in Italian.

Working on the code, as a person or an agent: start from [PROGETTO.md](PROGETTO.md) (state and decisions) and [AGENTS.md](AGENTS.md) (roles, workflow, code rules, commands, publishing).

## How it is built
| File | Content |
|---|---|
| `src/core.js` | Pure logic, no DOM: dates, standard library, loads, timer steps, YAML programme import/export, aggregations for analytics. Covered by the unit tests. |
| `src/vendor/` | [js-yaml](https://github.com/nodeca/js-yaml) 4.1.0 (MIT), the only third-party code, inlined by the build. |
| `src/charts.js` | Dependency-free SVG charts (columns, stacked columns, lines, horizontal bars) with tooltip and table. |
| `src/app.js` | Interface: Home, calendar, timer, tests, analytics, settings, backup, notebook, diagnostics. |
| `src/style.css`, `src/index.html` | Style and page skeleton. |
| `public/` | Manifest, service worker and icon. |
| `build.mjs` | Produces `dist/index.html` (single file for previews) and `docs/` (installable version published by GitHub Pages). |
| `test/core.test.js` | Unit tests of `core.js`, on `fixture.yaml` (sample programme). |
| `test/browser.mjs` | Runs all the browser tests below in headless Chrome and reports which ones were skipped. |
| `test/e2e.mjs`, `e2e-real.mjs`, `e2e-import.mjs`, `e2e-timer-scroll.mjs`, `e2e-gestures.mjs`, `ui-audit.mjs` | Whole app; deleting a programme in progress; overlapping imports; page locked under the timer; touch gestures; sizes, text and overflow on every screen. They run on invented data (`test/fixtures/`), so they work in a clean clone. |
| `test/backup-privato.mjs` | Optional: opens the real backups in `private/` (not versioned), visits every screen and checks that the logs do not change. |

## Data model (in short)
- **Library**: 56 standard exercises with only a name and a category (`LIBRARY` and `SECTIONS` in `core.js`), plus the ones the user creates. Categories are training qualities (Fingers, Strength, Power endurance, Endurance, Technique, Conditioning, Mobility, Other); there is no warm-up category. Their colours (`--c-*` in `style.css`) were chosen by hand: some pairs are close (see the comment there), so the category name is also in the library and in the accessible label.
- **Training day** (internally still a "session" object): the exercises of one date, from an imported programme or added by hand. The day is the unit: a day with no exercises is a rest day and is removed from the data (`pruneEmpty` on every save). Copying or moving onto a day that already has exercises appends to it.
- **Block**: an exercise *on that day*, with its own parameters (rounds, seconds or reps, rests, L/R, grip, reference test and %, surface, note). Nothing is shared between days.
- **Test**: definitions with their own parameters; the latest result is the max used to compute kg.
- **Trip** (`S.trips`, v13): name, place, approximate dates (`YYYY-MM` or `YYYY-MM-DD`), status, notes, status Idea/Confirmed/Done (old Possible and Dropped become Idea), `since` (day it was added, start of the countdown ring), projects (grade, sector, style, status, sent date, notes). Separate from training data; cleaned by `Core.cleanTrips` on load and restore.
- **Day log** (`S.logs`): one per training day, filled exercise by exercise (`bid` = block id): minutes, sets done, missed reps, load, RPE, surface/grade, note. Each logged exercise can be edited or deleted later (tap the ✓ line). The day-level `rpe`, `feel`, `notes` fields of older logs are kept but no longer shown or edited.
- The state has a version (`v`) and `migrate()` in `app.js` brings old data forward on every launch.
  Version 7 moved the interface from Italian to English: default names (standard exercises, test templates, default
  surfaces) and the SX/DX side labels are renamed (`LEGACY_NAMES`, `normSide`); anything the user typed is left alone.

## Customising
- Programme file format: `importYaml` / `exportYaml` in `core.js`, documented in [GUIDE.md](GUIDE.md#programme-files).
- Standard exercises and sections: `LIBRARY` and `SECTIONS` in `core.js`. Name recognition on import: exact library
  names first (English, and the Italian names of earlier versions), then `STD_RULES`, which accepts both languages.
- Test templates: `TEST_TEMPLATES`. kg formula: `loadKg`.
- Colours: CSS variables at the top of `style.css`. The three group colours in the charts are validated for colour
  blindness: if you change them, run the check again.
