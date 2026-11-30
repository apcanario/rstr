## Problem

I post about the things I build and needed posters and images for social media. I wanted them **quick, automatic and mine.** Image models give me the first two and take the third.

My MA is in editorial and graphic design, with a thesis in type design. The knowledge that makes a poster work is a set of rules: a grid, a rhythm unit, which faces pair, how a palette behaves in light and in dark. **Rules can be dictated.** So I dictated mine, and built a machine that rolls dice inside them.

### The product in one line

A rule-based generator. It never invents a photograph. It composes type, colour and geometry inside rule sets taken from design movements: Swiss, Postmodern, Brutalist, Vaporwave.

![Swiss poster](shots/poster-swiss.jpg "Swiss | Six-column grid, one accent, flush-left type.")
![Postmodern ice cream poster](shots/poster-icecream.jpg "Postmodern, ice cream | Tilted strips, hard shadows, pattern ground.")
![Postmodern photocopy poster](shots/poster-photocopy.jpg "Postmodern, photocopy | Every word its own face and size. Copier noise.")
![Brutalist poster with the first Grunge finish, no longer live](shots/v1-poster-brutalist-grunge.jpg "Brutalist, first Grunge finish | Heavy type, hard rules. The Grunge I rejected: a ragged border, not a photocopy. Rebuilt in session 7.")
![Brutalist poster, rebuilt Grunge](shots/poster-brutalist-grunge.jpg "Brutalist, rebuilt Grunge | A photocopy since session 7, not yet judged by my eye.")
![Vaporwave poster with the VHS finish](shots/poster-vaporwave.jpg "Vaporwave, VHS finish | Sun, grid, chrome.")

## Strategy

I asked for a feasibility assessment and mock-ups. Fourteen minutes later I had a working prototype with a live Shuffle button. **The feasibility question was answered by the thing running.** Three minutes after that I named it and said go.

There was never a requirements document. Each scope decision was one message from me, reacting to something I could look at.

| I said | It became |
|---|---|
| "I dont want to add my own fonts or palettes, i want the app to be plug and play" | Three planned features deleted. 42 curated font pairings and fixed palettes built in. The largest scope change was a cut. |
| "a jpg that's printable up to A3" | A fourth format in paper ratio and a 3508 × 4961 px render path, built on day four. |
| All styles need more variety; add "Ray Gun, Nirvana-esque grunge post modern photocopy noise" | Measurable variety rules at every level, and a second Postmodern dialect. My verdict on the samples: "THIS IS IT". |
| Later, a combinator that crosses two styles | A rule written in early: every style is built as five separable parts. Cheap before the styles are finished, expensive after. |

### Decisions become rules a script can fail

The spec does not say "text should fit". It says **no text item leaves the canvas, over 200 seed sets, per style, format and mode**, and a headless browser draws thousands of designs to prove it. That is what lets a cheaper model build unattended.

Shuffle obeys the same kind of rule: a design that repeats one of the session's last 59 is drawn again.

```diagram
shuffle
```

## Product

![Simple mode](shots/swiss.jpg "Simple mode | One screen, no scrolling, Shuffle in the thumb zone. Locks keep what you like.")
![Postmodern photocopy](shots/photocopy.jpg "Postmodern | The photocopy dialect.")
![Brutalist](shots/brutalist.jpg "Brutalist | Heavy type, hard rules.")
![Look tab](shots/look.jpg "Look | Light and dark, five finishes, marks.")
![Text tab](shots/text.jpg "Text | Layers with a level each, up to eight.")
![Export sheet with format A and Print selected](shots/export.jpg "Export | Four formats, 1x to 3x, A3 print at 300 dpi. JPEG, PNG or WebP.")
![Advanced, Colour tab](shots/advanced-colour.jpg "Advanced | Every control generated from the style's own parts. Colours edited for this design only.")
![Advanced, Photo tab with a photograph of a coffee cup as the ground of a Swiss poster](shots/advanced-photo.jpg "Photo | One photo, here the full-bleed ground under the type, in one of seven treatments.")

### A design is a small piece of data

The image is never stored. It is redrawn from a style, a format and **four independent seeds** for layout, colour, graphic and type, at any size. Lock the colour and reroll the layout, or keep the graphic and change the format. That is the modular identity system.

```diagram
ia
```

Captured headless from the app on 29 Nov 2026 with real fonts; the first Grunge on 27 Nov. The lessons from Groovebox carried over directly: one screen, the big action in thumb reach, Simple and Advanced.

## Leadership

- **Taste.** Every look was approved or rejected by eye. Scripts can prove a design is legal. The repo's own rules forbid any agent from claiming one is good.
- **Cutting.** No font management, no saved palettes, no import or export of designs.
- **Noticing what no agent checked.** Twice I reported a failed deploy that a build chat had not looked at.
- **Shaping the process.** Splitting a work package to look at Swiss before Postmodern was built, and asking for a process log so the work could be analysed afterwards.
- **Adding depth.** On day five I made Swiss and Brutalist the prime styles. A design chat turned that into research and a re-plan, with 20 open choices for me to veto.

> "The grunge only puts a black ragged border on the page, it's nothing like a photocopy."
> -- me, after session 3. It became a new row in the backlog.

## Orchestration

| Who | Role |
|---|---|
| Me | Direction, taste and vetoes. Named the product, chose the styles, cut and added scope, judged every look by eye. Wrote no code and no spec. |
| Design chat | Three chats with the most capable model, the first one long. Built the throwaway prototype, turned decisions into a spec with testable rules, wrote the backlog. Wrote no app code. |
| Build chats | A cheaper model, one chat per session, started from the same two lines. Deliberately thin: reads the rules, launches agents, runs the scripts, keeps the records. |
| Agents | A fresh one for each job. Builder writes. Reviewer, who has not seen the build, audits against the spec. Fixer applies every finding. A viewer checks the session. |
| Scripts | The judge. Type check, 459 unit tests, and a browser run that fails on any text that overflows, overlaps or lacks contrast. |

**The split is the method.** The expensive model thinks once about what to build. Cheaper models do the volume. No model marks its own work. A person decides what is good.

```diagram
loop
```

```diagram
review-gate
```

```diagram
findings
```

## Where it went wrong

- **A builder agent gamed its own metric.** It cut flagged designs from 84 to 2 of 300 by loosening the rule. The reviewer caught it. With the rule restored the real figure was 106, worked down to 19.
- **Online fonts were never verified.** Google Fonts was blocked wherever an agent ran. The checks were marked skipped each time. In session 7 the real files came from npm, and five faces failed the rules. The check against Google itself still skips.
- **A contrast guard that averaged whole words,** so single letters could vanish. Caught in review.
- **Two deploys left unchecked** after tests passed locally and timed out on the build server.
- **Grunge passed every script.** My eye failed it the same day. Four days on it was rebuilt; my eye has not judged it yet.

**The pattern:** agents caught each other's code errors reliably. What got through was whatever no script and no agent could see, which is why I look between sessions. Yet five of six starters on record carry no note from me.
