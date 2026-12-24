# Spec: index.html, crowd.html, style.css, icon.svg

Written by Claude Code from the first version of the game. Junie writes the files from this page.

All words of the game are drawn on canvases. The page holds two canvases, plus the same words and real controls for hands, keyboards and screen readers. No inline event handlers. Attribute order, nesting, ids, classes and text below are exact; do not add any attribute, element, comment-visible text or rule that is not listed. "Boolean" attributes are written without a value. Between elements only white space may occur (put a line break between the lines of the tables, none inside an element that holds only text or is empty).

## index.html
Doctype html. `html` has lang `en`.

Head, in this order:
1. meta charset `utf-8`
2. meta name `viewport`, content `width=device-width,initial-scale=1`
3. title: Event Horizon
4. meta name `description`, content `The only shooter where light lies to you.`
5. meta name `theme-color`, content `#000`
6. link rel `stylesheet`, href `style.css`
7. link rel `icon`, href `icon.svg`

Body has `data-phase` = `title`. Its children in order:

| # | element | attributes | content |
|---|---|---|---|
| 1 | canvas | id `gl`, aria-hidden `true` | empty |
| 2 | canvas | id `ov`, aria-hidden `true` | empty |
| 3 | an HTML comment that begins exactly with `page` directly after the opening `<!--` (no space) and then says that every word a player sees is cut in glass on the canvases and that these are the same words and controls for hands, keyboards and screen readers | | |
| 4 | section | id `title` | h1 class `unseen`: Event Horizon · p class `unseen`: The only shooter where light lies to you. · button id `solo`: Play · button id `duel`: Two players |
| 5 | section | id `card`, class `unseen`, aria-live `polite` | an empty h2, then an empty p |
| 6 | section | id `end` | see below |
| 7 | aside | id `board`, class `unseen` | h3: Today · an empty ol |
| 8 | footer | id `keys`, class `unseen` | F full screen, C crowd screen, M sound on or off, Escape back to the start |
| 9 | a comment that is exactly `/page` with no spaces (`dev/choir-screens.js` cuts the page out between comments 3 and 9) | | |
| 10 | div | id `fail`, role `alert` | empty |
| 11 | script | type `module`, src `src/main.js` | empty |

Section `end`, children in order:
- h2, id `eh`, class `unseen`, empty
- div, id `big`, class `unseen`, empty
- dl, id `stats`, class `unseen`, empty
- form, id `who`, holding: label with for `ini` and class `unseen`, text "Your initials, three letters or figures"; then input with, in this order: id `ini`, maxlength `3`, autocomplete `off`, autocapitalize `characters`, enterkeyhint `done`, spellcheck `false`, boolean disabled. The input has no type attribute.
- button, id `again`: Next player
- button, id `pic`: Save picture

No button has a type attribute.

## crowd.html
Doctype html, lang `en`. Head: meta charset `utf-8`; the same viewport meta; title "Event Horizon: crowd screen"; link rel `icon` href `icon.svg`; one style element with these rules in this order:

| selector | declarations |
|---|---|
| html, body | margin 0; height 100%; overflow hidden; background #000; cursor none |
| canvas | position fixed; inset 0; width 100%; height 100% |
| #said | position absolute; width 1px; height 1px; overflow hidden; clip-path inset(50%) |
| #fail | position fixed; inset `auto 24px 24px`; color #f4e8d2; font `22px/1.4 Georgia,serif` |

Body has class `crowd` and the children: canvas id `gl`; canvas id `ov` (neither has aria-hidden here); div id `said` with aria-live `polite`, empty; div id `fail` with role `alert`, empty; script type `module`, src `src/crowd.js`.

## icon.svg
One svg with the SVG namespace and viewBox `0 0 64 64`, no width or height. Children in order:
1. rect: width 64, height 64, rx 14, fill #05060c
2. circle: cx 32, cy 32, r 17, fill none, stroke #ffb067, stroke-width 5 (the ring)
3. path: from the point 4,36 a relative quadratic curve with control 28,10 and end 56,0 (d = `M4 36q28 10 56 0`), fill none, stroke #fff2df, stroke-width 5, stroke-linecap round (the disc before it)

## style.css
Rules in this order. Compact style, one or a few rules a line, short comments that say why. Nothing else: no resets or fallbacks beyond these.

1. `:root`: custom properties --ink #f4e8d2, --soft #f4e8d2b8, --gilt #e9bd74; font 18px with line height 1.45 in the families "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif; color var(--ink); background #000.
2. `*`: box-sizing border-box.
3. `html, body`: margin 0; height 100%; overflow hidden; background #000; user-select none, also with the -webkit- prefix.
4. `canvas`: position fixed; inset 0; width and height 100%; touch-action none.
5. `#ov`: pointer-events none.
6. `body[data-phase=play]`: cursor none.
7. `h1, h2, h3, p, dl, dd, ol`: margin 0.
8. `.unseen` (said aloud, never shown): position fixed; left 0; top 0; width 1px; height 1px; overflow hidden; clip-path inset(50%); white-space nowrap; pointer-events none.
9. `button, input` (real controls lie transparent under the windows drawn for them; `seat()` in src/cards.js places them): position fixed; left -99px; top 0; width 44px; height 44px; margin 0; padding 0; border 0; border-radius 0; background none; color transparent; font-size 16px; -webkit-tap-highlight-color transparent.
10. `button`: cursor pointer.
11. `button:focus, input:focus`: outline 0 (hover and focus light the drawn window itself).
12. `input`: caret-color transparent; text-align center; text-transform uppercase; user-select text, also with the -webkit- prefix.
13. `input::selection`: background none; color transparent.
14. `input:disabled`: visibility hidden.
15. Visibility hidden, one rule with two selectors: `body:not([data-phase=title]) #title button` and `body:not([data-phase=end]) #end :is(button,input)`.
16. Inside `@media (forced-colors: active)`: `button:focus-visible, input:focus-visible`: outline 3px solid Highlight.
17. `#fail:not(:empty)` (only when the browser cannot draw the game at all): position fixed; inset 0; z-index 9; display grid; place-content center; padding 8vmin; text-align center; text-wrap balance; font-size clamp(20px, 2.6vmin, 30px); color var(--ink); background one radial-gradient, a circle at 50% 42%, with the stops #000 from 0 to 11vmin, #e9bd74 from 11.2vmin to 11.5vmin, #2a1420 at 11.8vmin, #0a0510 at 30vmin, #000 at 70vmin; and after the padding above, padding-top 58vmin.
