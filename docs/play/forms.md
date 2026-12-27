# rstr: the answers for the forms of Google Play

Play Console: **Monitor and improve > Policy and programs > App content**. The words of a form can differ from these; the facts stay the same.

| Form | Answer |
|---|---|
| Privacy policy | `https://apcanario.github.io/rstr/privacy.html` |
| Ads | **No**, the app has no ads |
| App access | **All functionality is available** without special access (no login) |
| Target audience and content | **18 and over** only (proposal, as for rlx) |
| Data safety: does the app collect or share any of the required user data types? | **No** |
| Data safety, if it asks more | Nothing is sent, so nothing is encrypted on its way; nothing is kept by me, so there is nothing to delete |
| Advertising ID | **No** |
| Government app | **No** |
| Financial features | **None** of these |
| Health | **None** of these |
| News app, if asked | **No** |
| Internet | Without the permission `INTERNET` the reserve for fonts (below) cannot be used at all, and nothing can leave the phone. I would leave it out; then two sentences of the privacy page go |
| Type, price | App, **Free**, no purchases in the app |
| Category | **Art & Design** (the other choice: Photography) |
| Tags | those that Play offers and that fit (art, design, graphic design) |
| Contact e-mail (public) | `pedro.canario.92@gmail.com`, the address on the other privacy pages |

**Target age.** Each age group under 18 brings more rules, and a group under 13 brings the Families policy. The age group is not the content rating: the rating stays "for everyone". Leave **Restrict Minor Access** without a tick. The other choice is 13 and over.

## Content rating (IARC)
**Content rating > Start**: your e-mail address, category **All other app types**.

| Question | Answer |
|---|---|
| Violence, fear | No |
| Sexuality, nudity | No |
| Bad language | No |
| Drugs, alcohol, tobacco | No |
| Gambling, or a game like it | No |
| Users can talk, or see content of others in the app | No. A file goes out only when the person saves or shares it |
| Shares the place of the user | No |
| Sells digital goods | No |
| Is a web browser or a search engine | No |

A tool for posters. The words and the photo are of the person and stay on the phone. Expected: the lowest rating in each region (PEGI 3, ESRB Everyone).

## The proof, from the code (26 December 2026)

| Claim | How it was checked |
|---|---|
| Words and pictures stay | A search of `src/`, `public/` and `index.html` for each way to send something (`fetch`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`): only `src/fonts.ts`, `src/ownfonts.ts` and `sw.js` fetch, and they send no word and no picture |
| What could ask Google | `src/fonts.ts` asks `fonts.googleapis.com` when a face is not in `fonts/gf/manifest.json`. Compared on 26 December 2026: all faces of the 108 pairings are in it, and all weights that Advanced offers for a title in Swiss, the only style with that choice. So it asks only when that list or the folder is missing, as in a build without `fetch_fonts.py` |
| No request in the pictures | `shots.py` says so when the page asks another host for anything. Eleven designs in six styles: nothing |
| What is stored | `localStorage` (`rstr.app.v1`), the databases `rstr-photos`, `rstr-fonts` and `rstr-tabs`, `sessionStorage` for the tab, and a cache of the fonts that came |

Look at this again each time a library or a permission is added. It was read from the code and seen in a browser. Of the Android app the APK was read on 27 December 2026 (PL-20): it asks the phone for `INTERNET` and nothing else (a second right in it is the app's own, from androidx, and gives nothing), has `allowBackup="false"`, and holds all fonts of the bundle. It was not seen on a phone.
