# Spec: src/board.js

Written by Claude Code from the first version of the game. Junie writes the module from this page.

Today's top ten scores, kept on this machine only (works offline). No imports. Exports: `named` (function) and `Board` (class). A small file: about 20 lines.

## Day text (private helper)
From `new Date()` (local time): full year, month 1-12, day of month, joined by `-`, with NO zero padding. Example: `2026-3-7`.

## `named(s, mine = false)`: a saved name as every screen writes it
1. s = String of (s, or the empty string if s is falsy). Remove all trailing `-` characters (only at the end).
2. If `mine` is falsy and s in upper case is exactly `YOU`, return `Guest`.
3. Otherwise return first character upper case + the rest lower case (locale-free). The empty string gives the empty string.

## `class Board`
- Constructor `(store = globalThis.localStorage)`; keeps it as `this.store`. The default is read only when the argument is undefined.
- `key()`: the text `event-horizon:` + the day text, worked out afresh at every call.
- `top()`: in one try block: read `store.getItem(this.key())`, use the text `[]` if that is falsy, JSON.parse it. If the result is not an array return a new empty array. Otherwise keep entries that are truthy AND whose `score` passes Number.isFinite (no conversion, so a text score is dropped) AND whose `name` is of type string; then the first 10 of those, in stored order (top does NOT sort). Any exception gives an empty array. The kept entries are returned as they are, extra fields included.
- `rank(score)`: 1 + the number of entries of top() whose score is >= the given score.
- `add(name, score)`:
  1. Entry e with fields in this order: `name`, `score`, `id`. name = String(name), upper-cased, every character outside A-Z and 0-9 removed, cut to 3 characters, padded at the end with `-` to 3. score = Math.round(score). id = Date.now() + Math.random() (called in that order, once each).
  2. List = a new array of top() followed by e, sorted by score from high to low with a plain numeric comparison (y.score - x.score; the sort is stable, so an equal older score stays ahead), cut to 10.
  3. In a try block, `store.setItem(this.key(), JSON.stringify(list))`. Any failure is silently ignored (storage full or blocked: the game goes on).
  4. Return e, even if it did not make the list.
- No other methods, no other state.
