# Optional extras

Each feature lives in its own files and depends only on `core.*` (themes also follow `colorblind.js` when it is there). To drop one, delete its files, its lines in the manifests, `popup.html` and `options.html`, and the edits listed here.

Everything is off by default. Settings are stored in `upkeep_config_v2.extras`, saved and synced with the rest; only what differs from the defaults is kept.

| Suffix | Loaded by |
|---|---|
| `X.js` | page (`document_start`), popup and options page: settings, generated CSS, pure functions, entries of the options page |
| `X.content.js`, `X.css` | page (`document_idle`; `core.content.js` at `document_start`) |
| `X.popup.js`, `core.options.js` | popup, options page |

| Feature | Files | Settings | Edits to existing files |
|---|---|---|---|
| Shared base | `core.js`, `core.content.js`, `core.popup.js`, `core.options.js` | | `popup.js`: `UpkeepPopup`, `extras=` in the diagnostics; `options.js`: `UpkeepOptions`; `options.html`: "Optional Extras" panel |
| Rounded corners | `corners.js`, `corners.css` | `round` | `upkeep.css`: `border-radius` rules using `data-ul-round` or `--ul-radius` |
| Even battlefield split | `half-split.js` | `half` | |
| Flat decision buttons | `flat-buttons.js`, `flat-buttons.css` | `flat` | |
| No embers in the main menu | `embers.js` | `hideEmbers` | |
| App themes | `themes.js`, `themes.popup.js` | `site`, `colors` | `upkeep.css`: fixed golds and text colors turned into tokens, `--ul-bf-deep`, `--ul-ds-tertiary`; `popup.js`: `extraFields`, `UpkeepPopup.colors`, `shownColor`, `paintChips`, reset button; `popup.css`: `.select-row[hidden]`; `popup.html`: hidden `#select-theme`, driven by `#ul-preset` |
| Font | `font.js`, `font.popup.js` | `font` | `popup.css`: `.select-row[hidden]` |
| Colorblind modes outside matches | `colorblind.js` | `colorblindApp` | none: reads Upkeep's `colorblindMode` |
| Clean card corners: one radius for every card, white specks of Alpha/Beta scans covered | `card-corners.js`, `card-corners.css`, `card-corners.content.js`, `scans.content.js` | `trim` | |
| Pure blacks on scans | `blacks.js`, `blacks.content.js`, `scans.content.js` | `blacks` | |
| Game log export | `game-log.js`, `game-log.content.js`, `game-log.popup.js` | `log` | |
| Draft and deck helper | `deck-helper.js`, `deck-helper.content.js`, `deck-helper.css`, `rank.js`, `winrates.js` (made by `scripts/winrates.py`) | `helper` | |
| Deck builder: suggests three decks after a bot draft, applies a pasted list | `deck-builder.js`, `deck-builder.content.js`; needs the helper above | `helper` | |

Sources and licenses of the bundled data and of the deck builder: `THIRD-PARTY.md`.

`scans.content.js` reads the card pictures for both corners and blacks, one at a time and only while one of them is on.

The entries in `popup.html` have ids starting with `ul-`.
