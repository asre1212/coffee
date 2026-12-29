# The Coffee Gazette

A personal, offline-capable brew log for pour over, espresso, and French press —
styled like a small-town newspaper. Designed to be opened in Safari and added to
the iPhone Home Screen as a standalone app.

**Live app:** https://asre1212.github.io/coffee/

## Features

- Log beans per brew method with roaster, roast level, caffeine, origin
  countries, altitude (MASL), a 0–5 rating, and free-form brew instructions
- Espresso filters for Cortado, Americano and other or unclassified drinks.
  Set the drink on each recipe in Edit. Older records stay unclassified.
- Use Existing Bean links recipes by bean ID. Each linked recipe shares the
  name, roaster, origins, altitude, tasting notes, cup profile, process,
  varieties, lot details and source link. Roast, rating, caffeine and brew
  instructions remain specific to the recipe.
- Enter elevations in metres, including ranges like `1,500–1,950`. The
  profile shows feet alongside metres.
- Roll-up views by **origin country** and by **altitude**
- Search entries by name, roaster, origin, altitude, or instructions
- Optional coffee bag photo lookup that can prefill a new entry and mark
  fields as found, inferred, conflicting, or not found
- Notes & bookmarks scratchpad
- Backup/restore as JSON; export to Excel (.xlsx)
- Works fully offline once loaded (service worker caches the app shell)

## Where data lives

Normal log data stays on the device: `localStorage` is the primary store,
mirrored to IndexedDB on every save as protection against eviction. Use **⚙ →
Download Backup** regularly — the settings sheet shows how long it's been since
the last backup.

To move to a new phone: Download Backup on the old device, open the app on the
new device, ⚙ → Choose Backup File.

### Adding researched profiles to an existing journal

Download a JSON backup first. Keep it private and retain the original.
In a copy, add optional strings `tastingNotes`, `sensoryProfile`, `process`,
`varieties`, `lotNotes` and `sourceUrl` on each matching record in `beans`.
Use `countries` for an array of origins and `altitude` for metres.
Espresso entries can carry `drinkStyle` (cortado, americano or other).

Choose **Settings → Fill missing profiles** to read the enriched copy.
It matches bean ID, name and roaster and fills blank fields only. An unset
roast can be filled from the same method, recipe ID and bean ID. No entries
are added. Drink styles, ratings, instructions, timers and notes stay local.
Use Edit for corrections. **Choose Backup File** is a separate full restore
that replaces the journal.

## Repo layout

| Path | What it is |
|---|---|
| `index.html` | Markup + all CSS; loads the vendored libraries and `app.js` |
| `src/app.jsx` | **The app source. Edit this file.** |
| `app.js` | Compiled output of `src/app.jsx` — do not edit by hand |
| `vendor/` | Pinned local copies of React 18.3.1, ReactDOM, SheetJS 0.18.5 |
| `sw.js` | Service worker (offline cache) |
| `manifest.webmanifest`, `icons/` | PWA install metadata |
| `build/` | In-browser compiler (vendored Babel) for rebuilding `app.js` |

The XLSX library is only loaded when an Excel export is requested, so it does
not slow down app startup.

## Making changes

1. Edit `src/app.jsx`.
2. Rebuild `app.js`: from the repo root run any static server, e.g.
   `python3 -m http.server`, open `http://localhost:8000/build/compile.html`,
   click **Compile**, download the result, and replace `app.js`.
3. Bump `CACHE_NAME` in `sw.js` (any new string) so installed devices pick up
   the new version on their next online visit.
4. Commit and push. GitHub Pages serves the repo as-is; there is no CI build.

There is deliberately no Node/npm toolchain — the "build" is a single Babel
JSX transform that runs in the browser using the pinned copy in `build/`.

## Deployment

GitHub Pages, serving the repository root from the `main` branch. Everything
is static; no build step runs on GitHub.

## Auto Backup

Open **Auto Backup** in settings or notebook tools and choose a writable external folder on a supported browser. It keeps up to two distinct saved versions of brew entries, bean details, notes and delivery receipts. Restore only after reviewing the confirmation. Existing manual backup options are unchanged.

Automatic backup files are written only to the selected folder; the web app stores the folder permission, not copies. iPhone Safari and Home Screen web apps cannot write automatically to a chosen Files folder. Use the regular manual export and **Save to Files** instead. Keep your exported files private.

## Saving and recovery

| State | What to do |
|---|---|
| Entry save failed | Keep the form open and use **Retry saving** after storage is available. Copy unsaved field values elsewhere before closing the form. |
| Notes save failed | Keep the page open. **Download Backup** preserves the current journal and notes; retry saving when storage is available. |
| Recovery-copy warning | The primary journal saved, but the IndexedDB mirror did not. Download a backup and retry; the older mirror is not the latest saved journal. |
| Another tab changed the journal | Preserve any unsaved fields or notes first. **Reload latest** asks for confirmation and discards this page's unsaved edits. It does not merge the two pages. |
| Startup recovery failed | Avoid clearing browser storage. Keep any available backup files; **Retry recovery** reloads with confirmation, or use Settings to restore a supported backup. |
| Backup read/import failed | Keep the selected file. When storage is available, select it again. If the journal changed during reading, review those changes before choosing to replace them. |

**Download Backup exports the journal and notes, not an unsaved New/Edit form.**
Cancel, Escape and closing that form retain their existing discard behavior.
Do not use Refresh App or reload as a substitute for preserving an unsaved form.
Verify a downloaded JSON file is present before relying on it for recovery.
Manual native exports and supported legacy imports retain their formats; current
Auto Backup envelopes also require a valid stored payload digest.

For maintainers, write ownership is intentionally narrow:

| Owner | Responsibility |
|---|---|
| `assistant-inbox-core.js` | Serializes primary journal data and delivery receipts together; accepted encrypted delivery writes through the core. |
| `src/app.jsx` `writeJournal` | Checks recovery/readiness and expected primary snapshots for UI saves, imports and automatic restores; explicit editor saves/deletes additionally coordinate with cooperating editors through a Web Lock. |
| `src/app.jsx` `mirrorCollection` / `idbSet` | Queues recovery-mirror writes after primary saves and skips a snapshot that is already stale when its database opens. A failed mirror is reported separately. |
| `auto-backup.js` | Manages selected external-folder copies and verifies restore envelopes; its adapter applies supported data through the app's primary write path. |
| `sw.js` | Caches the app shell, not the journal. Manual refresh preserves the healthy shell until installation succeeds. |

Notes, delivery and imports do not share an atomic global editor lock. Keep the
snapshot guards and receipt cohort together when changing any write path.
A code rollback does not roll browser data back: preserve private JSON exports
before switching local test releases, and validate restoration with synthetic
fixtures before relying on an older release. Never clear journal storage or
remove the only healthy offline shell merely to reverse a code change.

## Local regression checks

Run the storage/delivery and offline/update handler checks with Node 20+:

```sh
node --test tests/assistant-inbox.test.cjs tests/service-worker.test.cjs tests/manual-refresh.test.cjs tests/delivery-cli.test.cjs
```

For the actual app in a mobile-size Chromium viewport, install Playwright in your
local test environment, then run:

```sh
node tests/assistant-inbox-ui.test.cjs
node tests/offline-shell-ui.test.cjs
node tests/backup-compatibility-ui.test.cjs
node tests/journal-ui.test.cjs
node tests/splash-ui.test.cjs
node tests/external-folder-ui.test.cjs
node tests/worker-update-ui.test.cjs
node tests/save-feedback-ui.test.cjs
node tests/storage-consistency-ui.test.cjs
node tests/write-contention-ui.test.cjs
node tests/restore-status-ui.test.cjs
node tests/keyboard-modal-ui.test.cjs
node tests/import-order-ui.test.cjs
node tests/import-read-failure-ui.test.cjs
node tests/storage-event-read-ui.test.cjs
node tests/text-reflow-ui.test.cjs
```

`PLAYWRIGHT_MODULE` can point to an installed Playwright module and `CHROMIUM_PATH`
to an existing Chromium executable. The offline test uses a synthetic local
server and a second app on the same origin. It checks a failed HTTP navigation,
offline reopening, and manual refresh without removing the other app's cache or
registration. These automated checks do not replace installed-device testing.

The backup compatibility checks use only synthetic local files. Current Auto
Backup files must pass their stored SHA-256 digest before a restore confirmation
is shown; normal manual exports and supported legacy imports keep their existing
format. The startup check verifies no splash and usable journal entry in ordinary and
emulated standalone Chromium launches; it does not claim installed iPhone behavior.
The external-folder test mocks the picker and permission-handle boundary with
in-memory files; it does not claim native directory-picker or Files testing.
The worker update test exercises failed and successful installations using a
synthetic local server before checking offline reopening.

If saving fails, the entry form stays open and a warning offers **Retry saving**.
Notes stay on the current page until retry succeeds; keep the page open or use
Download Backup to preserve that in-memory journal. A separate warning identifies
when the journal saved but its IndexedDB recovery copy could not be updated.
The save-feedback test uses synthetic blocked storage and delayed mirror writes.

If another tab changes the journal, this page keeps its draft and asks you to
reload the latest saved version before saving again. Reloading requires
confirmation because it discards unsaved edits. This is stale-page feedback,
not an atomic multi-tab merge. If a recovery copy cannot be read or validated,
it remains unchanged; retry recovery or restore a supported backup in Settings.
The browser checks explicitly await asynchronous IndexedDB/cache conditions via
`tests/wait-for-async.cjs`; worker lifecycle assertions verify both the document's
controller and the active worker's fixture version before offline reopening.

Supported explicit entry saves and deletes use a nonblocking Web Lock to coordinate
with other current editors; a busy editor keeps its draft for retry. The write
also checks its captured journal snapshot. Notes, imports and delivery retain
their existing guards, so this is not a global atomic write/merge guarantee.
Restore confirmation stays visible if a later folder-metadata refresh fails.

Custom modal sheets move focus to their heading, contain Tab/Shift+Tab, keep the
background inert and return focus on close. A native Auto Backup child dialog
keeps its own Escape behavior. The keyboard check uses 280px, 320px and 390px viewports;
it is not a physical iPhone or assistive-technology certification.

`tests/prior-release-ui.test.cjs` is a separate release-transition check. Set
`COFFEE_PRIOR_RELEASE` to a verified local archive of prior PR commit
`5c7140b56fc400f35c504a6b63b76494eb719e87`, with adjacent `prior-manifest.json`
containing its commit and file hashes. It serves those whole files, then current
files, on one local origin; it never accesses the live app or rewrites worker
source. The review release matrix records the archive setup and observed hashes.

Native JSON import keeps the newest selected file. If the journal changes while
a selected file is being read, it asks you to review and select the file again;
it does not replace intervening changes. The text reflow check doubles computed
CSS font sizes in Settings and New/Edit entry sheets, including failed-save
draft retention and keyboard retry. It is distinct from browser zoom or OS Dynamic Type.

## Recipe sheet and timer

Select a Pour Over coffee and use Start timer at the top, or use Timer beside a
Pour Over entry in the list, Origin or Altitude. Espresso and French Press keep
their recipes and any saved plans without showing timer controls. Missing or ambiguous instructions open
manual setup. Aa enlarges the instructions. Edit opens the existing
entry form. For an automatic timer, use a single water target and two times
measured from brew start, for example: “Grind: 16 clicks, coffee 18 g, 94°C,
300 g water by 2:00, drain at 3:00.” Separate facts with commas, sentences or
new lines. Times may also use seconds or minute and second units. The preview
in the form and the sheet both read the original text. No storage migration is
needed. A plain gram weight immediately after the grind is treated as a likely
dose only with a temperature, distinct water target and matching timing context.

Start timer uses the current plan immediately. For missing or conflicting
targets, fill in total water and the two elapsed deadlines and use Save & start.
Edit timer plan lets you correct the values without editing the recipe. Automatic
and manual plans live in optional versioned brewTimer metadata on each entry,
including in JSON and folder backups. No setup is shared across brew methods.
A manual override applies to its original instructions. After an instruction
change the app uses the new explicit targets, or asks for missing values. The
previous manual values remain available for review until replaced. Manual
values entered before v4.4.0 were session-only and cannot be recovered.

Water target now shows cumulative grams at each whole elapsed second. A
steady 280 g pour in 60 seconds reaches 140 g at 30 seconds. For stages,
write “Pour 60 g by 0:10, bloom until 0:30, add 220 g by 1:10, drain at 2:00.”
“Pour to 280 g by 1:10” gives the same cumulative result. Rest for 20s
also works in place of bloom until 0:30. Each stage uses a steady rate.
An ambiguous second amount needs manual setup for a single steady pour.
The target stays fixed during rests, pause and drainage.

The compact layout uses smaller text under 560 CSS pixels, with a separate
wide recipe layout and a large countdown in both. After two
preparation seconds, the countdown runs to the pour deadline, then counts down
the remaining time to the total drain deadline. Weights are targets, not sensor
readings. Keep the app open for live cues. Returning from a suspended tab
recomputes the phase from the device clock. Reloading or closing ends the timer.

Run node tests/brew.test.cjs for the parser and timeline, then run
node tests/brew-ui.test.cjs with the same Playwright environment as the
journal tests. Set BREW_SHOTS to a local directory for synthetic screenshots.
