# mackeys - the keys a Mac's reader is shown (2026-12-06)

## What it guards

The app writes every key the Windows way (`Ctrl+K`, `Alt+Shift+L`, `F1`, `Page Down`). On a Mac `js/penumbra_keys.js`
(`window.PenumbraKeys`) turns each one into the key that keyboard has, as it is shown:

| written | in a sentence, tooltip, toast, help | on a chip (the "?" sheet, menus, Quick actions) |
| --- | --- | --- |
| Ctrl+Shift+D | Cmd+Shift+D | ⇧⌘D |
| Alt+Shift+L | Option+Shift+L | ⌥⇧L |
| Ctrl+Space, Ctrl+Q, Ctrl+Tab | Control+Space ... (Cmd+Space is Spotlight, Cmd+Q quits, Cmd+Tab switches apps) | ⌃Space |
| F1 | fn+F1 | fn F1 |
| Page Down, Home | fn+Down, fn+Left | fn ↓, fn ← |
| Backspace, the Menu key | Delete, left out | Delete, left out |

Off a Mac every function gives back what it was given.

One key the same file makes work: **Shift+F10**, which opens the right-click menus from the keyboard. The menus wait for the
`contextmenu` event the browser sends for it, and a Mac's browsers send none (Chromium leaves it out there on purpose), so on a
Mac the helper sends that event to the element with the focus, after everyone who takes the key itself.

Two strengths, and the difference matters:

- **plain** (`text(s)`): only a name with Ctrl or Alt in it. Used wherever a reader's own words can pass (tooltips, toasts, the
  assistant's answers): "an F1 visa" stays.
- **full** (`text(s, true)`): F keys, Page Up / Down, Home / End, Backspace and Shift+F10 too. Only for words the app wrote.

A new key name needs nothing when it is a tooltip of the report page, a toast, a menu row (`note`, `title`), a row of the "?"
sheet, a Quick actions row or part of the help. Anything else that a script writes goes through `_pnbKeyText` / `_pnbKeyHtml`
(main.js), or `PenumbraKeys.dom(el, true)` once the piece of page is built. A sentence index.php writes gets `data-pnb-keys`.
In the help: `<kbd>Ctrl</kbd>+<kbd>K</kbd>`, never `<code>`, no "on a Mac" aside; `.pnb-key-win` marks words only a Windows
keyboard needs, `.pnb-key-lit` a passage that stays as written.

## Files

| file | role |
| --- | --- |
| `run.py` | the runner (below), the judging, the mutants |
| `mk_harness.py` | `mac.html` = the wsmenu suite's page (the real main.js on a 300-row fixture) plus the helper, Quick actions, Find and cell selection; `?plat=mac` / `win` sets `navigator.platform` from the first script on |
| `driver.js` | what the page shows, as plain data: `window.__mk.S.<scenario>()` |
| `unit.js`, `tables.json` | the helper alone: what is written, what a Mac gets, turned twice, and Windows |

## Running

```
py -3 run.py                   the live files
py -3 run.py --stage DIR       a candidate in the app's layout (what it lacks comes from live)
py -3 run.py --mutants         50 mutants; --mutant NAME[,NAME] for some
py -3 run.py --control         the app without js/penumbra_keys.js: nothing breaks, every Mac check goes red
py -3 run.py --scn help,tips   a subset;  --dump  what each page showed
```

About 90 s; the mutants about 10 minutes. It builds on the `wsmenu`, `colmenu` and `colopt` pages (the folders beside it;
`PNB_COLMENU_DIR` names another colmenu folder) and renders the help with `helpv2\render.php`.

## Checks

Each scenario opens the page as a Mac and as Windows and compares the two.

| scenario | checks |
| --- | --- |
| unit | `U-tables`: 570 and more |
| static | `X-pages` index.php, dashboard.php and the admin tools' chrome load the helper before everything that names a key; `X-oneTest` no other script asks what computer this is; `X-plain` the helper is ASCII and old syntax (a Safari that cannot read one character drops the file); `X-asides` |
| page | `P-none` no Windows name in a title, placeholder or label; `P-same` / `P-win`; `P-handle` the F2 handle; `P-aria` the keys a screen reader is told (`Meta+`) |
| sheet | `S-rows`, `S-keys` (the pinned rows), `S-left`, `S-legend` (the line about the symbols, a Mac's only), `S-win` |
| press | every key the sheet names for the page, the table and the console, pressed as that keyboard sends it (Option+Shift+L arrives as "Ò"), on a page where it has something to do: `K-same` the Mac key does what the Windows key does (what it took, clicked, opened, selected, said, copied); `K-taken` and it did something; `K-menu` Shift+F10 opens the menu once, with the focus in it, not over a control that takes the key itself, and in the popped-out console too; `K-win` off a Mac the helper sends nothing |
| quick | `Q-opens` by this keyboard's own key; `Q-caps`, `Q-words`, `Q-left`, `Q-back` |
| menus | `M-page`, `M-tips`, `M-sel`, `M-left`, `M-win`: the page's, a heading's, a cell's and a selection's menu |
| find | `F-tips`; `F-optA` Option+A selects (on a Mac it types a letter: the key counts, not the letter); `F-optOther` |
| words | `W-toast` (with a link whose address holds `Alt+5`: untouched), `W-tips` every loading tip that names a key, `W-ai` an answer with a code block (untouched), `W-editor` the empty SQL editor's tip |
| help | the whole rendered help through main.js's own loading: `H-left` nothing left, `H-kbd`, `H-note`, `H-asides` |
| tips | real hovers: `T-late` a title written after the page loaded, `T-cell` a cell's own title stays, `T-single` one with a single key |
| arrows | `A-field` Cmd+Up / Down belong to the field you type in; `A-page`; `A-wide` Cmd+Left at the edge of a wide table is not the browser's Back; `A-narrow` a table that fits leaves it alone |

A real Mac was never used: what macOS and its browsers keep for themselves is from their own help pages (see the key list in
the mackeys notes). Every check here simulates one through `navigator.platform` and Cmd (metaKey) events.
