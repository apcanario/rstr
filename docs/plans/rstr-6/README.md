# RSTR-6: the weights of a variable font of a person's own, and the first nightly runs

2026-12-25. Branch `restructure/RSTR-6`, begun from `main` at `c8692a9`. Items 138 and 006, in this order; then the minutes of the check for item 153.

## 1. The weights (item 138, spec 6.1)
![Weight for a variable font in Brutalist](weight.png)

- **The weights on offer:** each hundred of the axis, its two ends and its default. The browser gets the file with the whole span of weights, so it draws each one from the axis and fakes none.
- **The control Weight in each style.** It was in Swiss alone. Now each style has it for a person's family with two weights or more. The built-in pairings keep it in Swiss alone.
- **Ruling:** static files of a person get the control too. One rule for "a family of yours" is simpler than one for each kind of file.
- **Ruling:** the title of a new design takes the weight nearest 800, as for any family, and the small text a weight near 400.
- **A design from before keeps its look** (asked for by the conductor of the run). It has no mark `own.axes`, so a variable font is its default alone there. The first head of the pull request (fbdf3159) changed such designs; the new browser case has nine red lines on it.
- **Ruling:** all words of the title that are in the family take the weight, also Photocopy's second face and the bold of Raw. Swiss Now sets a title in two faces by rule; there the weight leads.
- **Words:** none is new. The row of the family joins two that the app had: "200 to 800" and "of a variable font".
- **A font that an earlier version kept** has no axis in its record. The app reads the file again at the start, one time.

## 2. The reader
One fresh agent, which had not built it. Nothing that blocks; five points, all repaired:
1. At a weight where the font is too wide, the default draws the design, and the control went away with the font (10 of 24 designs with a made-up measure). Now it stays.
2. A static file of the default weight took the place of the variable font. Now each has a place.
3. A large file was read once for each span of weights. Now once for all.
4. The worker of Export could keep the list from before the axis was known, so the page made each file itself. Now it takes the new list.
5. A test never gave Grain to three styles. Now it does.

The reader did not read the repairs. It compared 240 designs with no own font before and after: identical.

## 3. Proof
- `tests/own.test.ts`: 21 tests. `node tests/front/own.mjs`: 31 cases, 4 of them new. `own.mjs plant`: seven new faults. The mark of a design came after the reader; no second pair of eyes has read it.
- An old planted fault is not found in each run, on `main` too: item 155.
- Not tried: Safari, Firefox, a phone, a real variable font of a person, a file near 25 MB.

## 4. The nightly runs (item 006)
Both are green; the longest job used 23 % of its limit. The table: `docs/PROCESS.md`, 25 Dec 2026.

## 5. The minutes of the check (item 153)
Pull request 30: 4 min 39 s, green, on five machines; every unit test and 4 of the 17 smoke parts. Not every test, so item 153 stays open. The seconds of each machine are in the item.

The next head, fbdf3159, had the same app code and was red in `app`: "sw-rethink did not load from the bundle", after three waits of 30 s; then all other fonts came. The cause that fits: the server of the smoke tools had one thread, and a browser opens connections ahead and can leave them empty. With one empty connection the old server gave no answer in 8 s; now each connection has a thread and it answers in 0.01 s. The log does not show the connection itself, so for that run it is the likely cause, not a seen one.
