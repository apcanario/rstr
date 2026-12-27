# rstr on Google Play

Everything that the store page needs, and what is missing. State of 27 December 2026.

| What | Where | State |
|---|---|---|
| Name, short and full description, alt texts | `listing.md` | draft |
| Icon | `icon-512.png`, from `public/icon.svg` | Pedro chose it, 26 December 2026 |
| Feature graphic | `feature-graphic-1024x500.png` | there |
| Pictures | `phone/`, `tablet-7/`, `tablet-10/` | there: 7 for phones (1080 x 1920), 2 for 7 inch (1296 x 2304), 2 for 10 inch (1620 x 2880), each in the frame of the Kuro Suite |
| Answers for the forms | `forms.md` | there |
| Privacy page | `public/privacy.html` | https://apcanario.github.io/rstr/privacy.html, live after the merge. In the app: Kept, then Privacy (row PL-8) |
| Package name | `capacitor.config.json` and `android/app/` | `com.apcanario.rstr`, **proposed, Pedro's yes is open**. It can never change after the first upload, so say yes to it before that. All places: `git grep -l com.apcanario.rstr`, and the folders `java/com/apcanario/rstr`; `tests/android.test.ts` says when one was forgotten |
| Android project | `android/`, `capacitor.config.json` | there, see below; not seen on a real phone |
| Signed bundle | | **missing**: it needs the release path (point 12) and the four secrets (point 7) |

The pictures again: `python3 tools/fetch_fonts.py --from npm && npm run build && python3 docs/play/shots.py`. Phone pictures are 9:16: Play refuses a side that is more than twice the other, so 1080 x 2400 would not go in. The icon files and the feature graphic alone, with no build: `python3 docs/play/shots.py icons`.

## Missing
- On a tablet on its side the poster is small, because the page is made for a phone. The pictures show a tablet that stands.
- `package.json` says version 0.1.0, a number that nobody gets. The first release sets it.

## The Android project
The page of `dist/` in a web view (Capacitor 8.6.3), as in `apcanario/vdo`. To make the APK (Java 21, Android SDK 36, `ANDROID_HOME`):

```
npm ci && pip install -r requirements.txt
npm run build:android                                    # the fonts, dist/, and both into android/
cd android && ./gradlew testDebugUnitTest assembleDebug  # app/build/outputs/apk/debug/app-debug.apk
```

| Point | Where |
|---|---|
| 1. Packages; Back | `package.json`; `MainActivity.java`, below |
| 2. `appId`, name `ks rstr`, background | `capacitor.config.json`, `android/app/src/main/res/values/` |
| 3. Target 36, Android 7 at least; the version from `package.json`, the code from `VERSION_CODE` | `android/variables.gradle`, `android/app/build.gradle` |
| 4. Icons: forms from `public/icon.svg`, so there is one file for all sizes; the round form at 80 %; one colour for themed icons | `node tools/launcher.mjs` writes them into `android/app/src/main/res/` |
| 5. The release path will know the project | `[release]` in `.agent/profile.toml`; `enabled` is still false |
| 6. The test APK | `.github/workflows/apk.yml`, below |
| 7. The four secrets: `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`, the upload key that the other apps have | **open, the owner's**: step 1 below |
| 8. No backup, so nothing goes into the Google account of the person | `AndroidManifest.xml`, `allowBackup="false"` |
| 9. Save and Share | `OutPlugin.java` and `OutFiles.java`, and `src/native.ts` on the page |
| 10. The fonts | `npm run build:android` goes through `tools/ready.py`: no bundle of fonts, no build |
| 11. No `INTERNET` permission | **open**: it is still there, as Capacitor writes it. Take it out when one install has shown that the app starts without it; then two sentences of the privacy page go (`forms.md`) |
| 12. The release path of the template (`scripts/release/` and `release.yml`) | **open**: it comes with `copier update` |

- **Save** puts all files of an export into Downloads, or none, and the sheet says so. Before Android 10 that takes a permission for all files, which the app does not ask for: there Save opens the share sheet.
- **A file that is not whole** never leaves the app: a piece that is not the next one, and a file with another number of bytes, are refused, and the sheet says that it did not work.
- **Share** is there in the app although its web view has no `navigator.canShare`. An app round the page that has no plugin `Out` is treated as a browser.
- **Back** closes the preview and leaves the privacy page for the design, as in a browser. On the first page it leaves the app, also with a sheet open (`MainActivity.java`).
- **The bars of Android** stand on the dark ground of the page, with light signs, on a phone in light mode too (`SystemBars` in `capacitor.config.json`, `styles.xml`). The page keeps its header under the status bar (`.app` in `src/app/app.css`); in a browser nothing moves.
- The web manifest of the site is still missing. It is not needed for Play.

### The test APK
Each push to `main` that changes the app makes one, after the merge of the row that brought it (PL-20): https://github.com/apcanario/rstr/actions/workflows/apk.yml, the last run, at the bottom `rstr-debug-apk`, a zip with the APK, kept for 30 days. **Run workflow** on the same page makes one by hand. It needs a login at GitHub. Each run signs with a debug key of its own, because no key file stands in this repo: **remove the app from the phone before you install the next one**, and with it goes what you have kept in it. An older test APK of rstr goes first too.

**On the phone:** the icon and the name under it (`ks rstr`); the start in flight mode; Export with two formats, Save, then the Files app, Downloads; Share, then a picture into a chat; the preview, Back; Kept, Privacy, Back: the same design; Back again: the app closes; the header under the clock, in light mode too.

## Pedro's steps, when the bundle is there
1. **Secrets.** https://github.com/apcanario/rstr/settings/secrets/actions, the four names above.
2. **Create the app.** https://play.google.com/console, *Create app*: the name, English (United Kingdom), **App**, **Free**, accept the declarations.
3. **Listing.** *Grow users > Store presence > Store listings*: paste `listing.md`, add the pictures. *Store settings*: category, tags, contact e-mail.
4. **Forms.** *Monitor and improve > Policy and programs > App content*: copy `forms.md`.
5. **Bundle.** https://github.com/apcanario/rstr/actions, the last run of `release`, at the bottom `release-aab`. *Test and release > Testing > Closed testing > Create new release > Upload*, and accept Play App Signing.
6. **Testers.** At least 12, in for 14 days without a break (https://support.google.com/googleplay/android-developer/answer/14151465). One list can serve all apps, at the same time.
7. **Production.** *Dashboard > Apply for production*.

**Not checked:** the screens of the Console (a button can have another name), the questions of the rating form, the app on a real phone.
