# Signature UI — style spec v1

6 Dec 2026. One look for every app: ram, grv, rstr, and every project started after them. A new project adopts this spec from its first screen: its design brief names it, its repo carries the copy, and its setup picks one mode (section 2) and assigns its hues (section 7) before any UI is built. It comes from rstr's pseudo-Swiss poster style, first built as an interface in ram. This file is the single source; each repo keeps a copy at `docs/design/SIGNATURE-UI.md` and does not edit it locally.

Reference mockups (6 Dec 2026): ram `portfolio/shots/m-*.png`; grv Play and Layer 1, rstr Style and Advanced Colour (`*-signature.jpg`).

## 1. The idea

Every screen is a poster built from a bento of flat rectangular tiles. Two neutrals, seven hues, one heavy display face, one serif. Colour means something or it is not there. Nothing is soft: no rounding, no depth, no in-between tones.

## 2. Tokens

```css
:root{
  /* neutrals */
  --ink:#0b0b0b;
  --paper:#F1E9DA;
  /* hues: always carry --ink text, in both modes */
  --pistachio:#B6DB3F;
  --salmon:#FF8F80;
  --violet:#A98BF0;
  --sky:#5AA7F2;
  --red:#F2503F;
  --mustard:#FFC233;
  --mint:#3FD0AC;
  /* structure */
  --rule:2px;        /* between tiles */
  --outline:2px;     /* outlined elements; 1.5px allowed under 28px tall */
  --target:44px;     /* minimum touch target */
}
```

| | Light (ram) | Dark (grv, rstr) |
|---|---|---|
| Ground | `--paper` | `--ink` |
| Text and icons on ground | `--ink` | `--paper` |
| Rules between tiles | `--ink` | `--paper` |
| Selected / active fill | `--ink`, text `--paper` | `--paper`, text `--ink` |
| Text on any hue | `--ink` | `--ink` |

An app ships one mode. Dark is the light mode with the two neutrals swapped; nothing else changes.

## 3. Hard rules

1. No border-radius on tiles, buttons, chips, fields, sheets or thumbnails. The only round things are things that are round by meaning: a record dot, a knob arc, the ram mic.
2. No gradients, shadows, glows, blurs, tints or transparency layers. A hue is used at 100% or not at all.
3. No grey and no third neutral. Lower emphasis is the same neutral at 55% opacity, used only for disabled or struck-through content.
4. Text on a hue is always `--ink`. Never paper on a hue, never a hue on a hue.
5. Hue text on ground is allowed only for a live value tied to a hue control (grv "80 · 20").
6. Text never wraps and never overflows a tile, chip or button: shrink the font size to fit. One line per label.
7. Tiles run edge to edge. No outer page margin, no gaps other than the 2px rule.
8. Every hue keeps `--ink` text at WCAG AA (4.5:1 or better). A new hue must pass before it is added.

## 4. Type

- **Anton** (400, uppercase, line-height 0.92, letter-spacing 0.005em): names, titles, numbers, buttons, tab labels. The wordmark of an app may be lowercase (`rstr`).
- **Newsreader** (400; 500 for emphasis): items, sub-labels, values, hints, body. Sentence case.
- Both bundled in the app for offline use. No other face in the interface (a poster rendered by rstr uses its own fonts; that is content, not interface).

Scale at 360 px wide:

| Role | Face | Size |
|---|---|---|
| Hero (a date, a style name, DROP, SHUFFLE) | Anton | 32–40 |
| Tile name | Anton | 22–28 |
| Number (bpm, bar, knob value) | Anton | 26–30 |
| Button, mode switch | Anton | 15–17 |
| Tab label | Anton | 12–13, +0.03em |
| Item, option label | Newsreader | 15–16 |
| Sub-label, unit, hint | Newsreader | 12.5–14 |

Extra letter-spacing (0.12–0.16em) is reserved for one hero action per screen (DROP, SHUFFLE).

## 5. Layout

- The screen is a column of rows; each row is a grid of tiles. Rules are the 2px gap showing the rule colour, not borders on tiles.
- Equal things get equal tiles (ram slots, grv sections, rstr styles).
- Fixed rows: header 50, tab bar 50–54 per row, action row 56–60. The content area takes the rest; no scrolling on a primary screen.
- Thumb zone: the primary action and the tab bar sit at the bottom.
- Tile padding 10–14. Content is left-aligned in tiles with a name and a sub-label; centred in buttons, tabs and single-value tiles.

## 6. Components

**Tile.** Rectangle on the grid. Three fills only: ground (off or neutral), hue (owns that hue, see 7), selected (active fill from the table in 2).

**Selection.** One rule everywhere: the selected option is filled with the opposite neutral. Mode switch, tab bar, format picker, style picker all use it. No tick boxes, outlines, underlines or glows to show selection. A tick box (square, 2px outline, filled with a ✓ when done) is used only for completing an item (ram focus view).

**On / off for something that owns a hue.** On is the hue fill; off is ground with neutral text (grv Lead / Arp, Echo / Phaser).

**Unavailable.** Diagonal hatch of the owner hue over ground, 5px stripe / 6px gap at 135°, label struck through (ram slot picker).

**Disabled.** Content at 55% opacity, tile unchanged.

**Empty / add.** Ground tile with a 2px dashed outline in the text neutral, label "+ …" (ram "+ add item").

**Chip.** Small outlined rectangle, Newsreader; on is the selected fill.

**Tab bar.** Row or two of equal tiles, icon above an Anton label; the active tab takes the selected fill.

**Primary action.** One per screen, a hue tile with a hero Anton label (rstr SHUFFLE in red, grv DROP in mustard).

**Icons.** Material Symbols, Sharp, weight 400, in the current text colour, 17–26 px. An icon supports a label; it replaces one only for universal actions (back, undo, download, chevrons, stop, record).

**Dial.** 270° arc: a 2px track in the text neutral, the value as an 11px butt-capped arc in the control's hue, the number in Anton in the centre, the name in Anton below.

**XY pad.** Ground tile with a dot grid in the text neutral; crosshair of two 2px lines and a square handle in one hue.

**Lanes and data marks.** Flat rectangles in the owner hue on ground; bar lines 1px dashed neutral at 35%; playhead a 2px neutral line.

**Sheet.** Full screen, a header band in the owner hue with the name in hero Anton, then rows separated by rules.

**Content preview** (a poster, a photo). Sits on ground with a 2px outline in the text neutral. The interface around it stays neutral so the content is the loudest thing on screen.

## 7. Colour assignment

- A hue is owned: one hue, one meaning per app, for the life of the app. Never decorative.
- Order of use: neutrals first, then one hue for the primary action, then hues for the things that need telling apart.
- **ram:** work pistachio, personal salmon, family violet, sports sky, Shōmen red, coaching mustard, apps mint.
- **grv:** drums salmon, bass mint, synth sky, layer 1 violet, layer 2 mustard; style name, stop and record red; playing section pistachio; DROP mustard.
- **A new app:** starts with the neutrals and one hue for its primary action; each further hue is added only when a thing needs telling apart, and is written into this list.
- **rstr:** red for Shuffle only. Everything else neutral. Palette swatches show the design's own colours as content.

## 8. Motion

- State changes are cuts or draws, 150–250 ms, no easing flourish. ram's strike-through draws across in about 250 ms.
- No animated gradients or glows. Where grv used them:
  - playing: solid hue fill, playhead moving in the lane;
  - queued for the next bar: the unavailable hatch in the section's hue, stripes marching, until it lands;
  - beat: the four square beat marks fill in turn.
- `prefers-reduced-motion`: all of it off, states still readable.

## 9. Voice of the labels

One or two words. Names in Anton, plain values in Newsreader ("Shuffle", "Offbeat", "Vertical"). No counters or badges unless the app's own spec asks for them.

## 10. Adopting it in a repo

1. Copy this file to `docs/design/SIGNATURE-UI.md`; add the tokens of section 2 to the app's root stylesheet and remove every other colour, radius, shadow and font variable.
2. Bundle Anton and Newsreader; drop the previous interface fonts.
3. Convert screen by screen, one to one: same controls, same positions, same behaviour. This is a reskin, not a redesign.
4. Check every screen against section 3 at 360 x 800 and at the app's largest layout; no text wraps or overflows.
5. Record the change in the repo's changelog and archive the before and after screenshots.

Where this spec replaces an earlier rule of the app (grv: DM Sans throughout, moving gradients in playing pads, a pulsing outline on the queued section), this spec wins and the app's own spec is edited in the same commit.
