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
| Package name | | `com.apcanario.rstr`, a proposal. It can never change after the first upload, so say yes to it before that |
| Android project, signed bundle | | **missing**, see below |

The pictures again: `python3 tools/fetch_fonts.py --from npm && npm run build && python3 docs/play/shots.py`. Phone pictures are 9:16: Play refuses a side that is more than twice the other, so 1080 x 2400 would not go in. The icon files and the feature graphic alone, with no build: `python3 docs/play/shots.py icons`.

## Missing
- On a tablet on its side the poster is small, because the page is made for a phone. The pictures show a tablet that stands.
- `package.json` says version 0.0.0. The first release sets it.

## The Android project: what has to be made
As in `apcanario/rdr`. The files under `.github/` are guarded, so they need a pull request with the label `guard-change`.

1. `@capacitor/android`, `@capacitor/cli` and `@capacitor/core` 8.6.3 in `package.json`, and `"build:android": "npm run build && cap sync android"`. Also `@capacitor/app` 8.x, or a handler of our own for Back: the core has none (read in its 8.6.3 source), so Back on the privacy page would leave the app and not return to the design. Try it on the phone: Kept, Privacy, Back.
2. `capacitor.config.json`: `appId` `com.apcanario.rstr`, `appName`, `webDir` `dist`, the background colour of the page. The base of the build is relative already.
3. `npx cap add android`. In `android/variables.gradle`: `compileSdkVersion` and `targetSdkVersion` 36, which Play asks of a new app. In `android/app/build.gradle`: `versionName` from `package.json`, and `versionCode` from `VERSION_CODE`, or Play refuses the second bundle.
4. Launcher icons from `public/icon.svg`: foreground, background, one colour for themed icons. The round form, for launchers that cut a shape: its path and circle inside `<g transform="translate(48 48) scale(.8) translate(-48 -57)">`, on the ground `#1c1d1f`. The test APK of 26 December has the old icon, a grid of dots.
5. `[release]` in `.agent/profile.toml`: `android = "android"`, `build = "npm run build:android"`.
6. A workflow like `apk.yml` of rdr, for a test APK of each push to `main`. `release.yml` comes with the release path of the template (`copier update`).
7. Four secrets in the repo: `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`: the upload key that the other apps have.
8. `android:allowBackup="false"` in the manifest, as grv has it. With `true`, Android can copy the storage of the app into the Google account of the person, and then the privacy page has to say so.
9. **Save and Share.** The page saves with a download link and `navigator.share`. The web view of Android has neither. So the Android project needs a small plugin that writes the picture to Downloads or opens the share sheet; `TakePlugin.java` in groovebox does it for an MP3.
10. **Fonts.** The build has to run `python3 tools/fetch_fonts.py --from npm` before `npm run build`, as `pages.yml` does, or the app has no fonts of its own and asks Google for each one. With them, `INTERNET` can stay out of the manifest.
11. **The web manifest** of the site is missing too. It is not needed for Play. The site has its icons: a favicon and an apple-touch-icon.
12. **The release path of the template** (`scripts/release/` and `release.yml`) is not in this repo yet.

## Pedro's steps, when the bundle is there
1. **Secrets.** https://github.com/apcanario/rstr/settings/secrets/actions, the four names above.
2. **Create the app.** https://play.google.com/console, *Create app*: the name, English (United Kingdom), **App**, **Free**, accept the declarations.
3. **Listing.** *Grow users > Store presence > Store listings*: paste `listing.md`, add the pictures. *Store settings*: category, tags, contact e-mail.
4. **Forms.** *Monitor and improve > Policy and programs > App content*: copy `forms.md`.
5. **Bundle.** https://github.com/apcanario/rstr/actions, the last run of `release`, at the bottom `release-aab`. *Test and release > Testing > Closed testing > Create new release > Upload*, and accept Play App Signing.
6. **Testers.** At least 12, in for 14 days without a break (https://support.google.com/googleplay/android-developer/answer/14151465). One list can serve all apps, at the same time.
7. **Production.** *Dashboard > Apply for production*.

**Not checked:** the screens of the Console (a button can have another name), the questions of the rating form, the app on a real phone.
