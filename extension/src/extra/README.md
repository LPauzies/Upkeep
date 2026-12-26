# Extra features

Each feature lives in its own files and depends only on `core.*` (themes and draft grades also follow `colorblind.js` when it is there). To take one, copy its files and the edits listed here;
to drop one, delete its files, its lines in the manifest and `popup.html`, and those edits.

| Suffix | Loaded by |
|---|---|
| `X.js` | page (`document_start`) and popup (except `game-log.js`): settings, generated CSS, pure functions |
| `X.content.js`, `X.css` | page (`document_idle`; `core.content.js` at `document_start`) |
| `X.popup.js` | popup |

| Feature | Files | Settings | Edits to existing files |
|---|---|---|---|
| Shared base | `core.js`, `core.content.js`, `core.popup.js` | | |
| Rounded corners | `corners.js`, `corners.css` | `round` | `upkeep.css`: `border-radius` rules using `data-ul-round` or `--ul-radius`; `#ul-round` |
| Even battlefield split | `half-split.js` | `half` | `#ul-half` |
| Clean card corners: one radius for every card, white specks of Alpha/Beta scans covered | `card-corners.js`, `card-corners.css`, `card-corners.content.js`, `scans.content.js` | `trim` | `#ul-trim` |

`#ul-...` are the entries in `popup.html`. Settings are stored in `ul_config` (`chrome.storage.local`).
