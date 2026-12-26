# Extra features

Each feature lives in its own files and depends only on `core.*` (themes and draft grades also follow `colorblind.js` when it is there). To take one, copy its files and the edits listed here;
to drop one, delete its files, its lines in the manifest and `popup.html`, and those edits.

| Suffix | Loaded by |
|---|---|
| `X.js` | page (`document_start`) and popup (except `game-log.js`): settings, generated CSS, pure functions |
| `X.content.js`, `X.css` | page (`document_idle`; `core.content.js` at `document_start`) |
| `X.popup.js` | popup |
| `rank.js`, `winrates.js` | page (`document_idle`): card ranking and win rate data |

| Feature | Files | Settings | Edits to existing files |
|---|---|---|---|
| Shared base | `core.js`, `core.content.js`, `core.popup.js` | | |
| Rounded corners | `corners.js`, `corners.css` | `round` | `upkeep.css`: `border-radius` rules using `data-ul-round` or `--ul-radius`; `#ul-round` |
| Colorblind modes across the app | `colorblind.js` | | none: reads Upkeep's `colorblindMode` |
| App themes | `themes.js`, `themes.popup.js` | `site`, `colors` | `upkeep.css`: fixed golds and text colors turned into tokens, `--ul-bf-deep`, `--ul-ds-tertiary`; `popup.js`: `extraFields`, `UpkeepPopupColors`, `shownColor`, `paintChips`, reset button; `popup.css`: `.select-row[hidden]`; `#ul-preset`, `#ul-site-colors`, `#ul-colors`, `#ul-reset-site`, `#ul-reset-colors`, hidden `#select-theme` |
| Font | `font.js`, `font.popup.js` | `font` | `popup.css`: `.select-row[hidden]`; `#ul-font`, `#ul-font-row` |
| Even battlefield split | `half-split.js` | `half` | `#ul-half` |
| Menu embers switch | `embers.js` | `embers` | `#ul-embers` |
| Pure blacks on scans | `blacks.js`, `blacks.content.js`, `scans.content.js` | `blacks` | `#ul-blacks` |
| Clean card corners: one radius for every card, white specks of Alpha/Beta scans covered | `card-corners.js`, `card-corners.css`, `card-corners.content.js`, `scans.content.js` | `trim` | `#ul-trim` |
| Flat decision buttons | `flat-buttons.css` | | |
| Focus ring of number fields (X) no longer cut off | | | `upkeep.css`: padding of `.pk-frame-body` |
| Ability text no longer hidden on hover (planeswalkers) | | | `upkeep.css`: `.pk-row-hit:hover` in menus |
| End-of-match backdrop no longer styled as a window | | | `upkeep.css`: `.match-record-scrim` left out of the dialog rule |
| Game log export | `game-log.js`, `game-log.content.js`, `game-log.popup.js` | | `#ul-status`, `#ul-save-log` |
| Draft and deck helper | `deck-helper.js`, `deck-helper.content.js`, `deck-helper.css`, `rank.js`, `winrates.js` (made by `scripts/winrates.py`) | `helper` | `#ul-helper` |
| Deck builder: suggests three decks after a bot draft, applies a pasted list | `deck-builder.js`, `deck-builder.content.js`; needs the helper above | `helper` | |

`scans.content.js` reads the card pictures for both corners and blacks, and loads before them: delete it only when removing both.

Themes and font share `.select-row[hidden]` in `popup.css`: remove it only with both.

Sources and licenses of the bundled data and of the deck builder: `THIRD-PARTY.md`.

`#ul-...` are the entries in `popup.html`. Settings are stored in `ul_config` (`chrome.storage.local`).
