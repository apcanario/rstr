// The files of the Android project that say the same thing as another file, and what may not come into them.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import config from '../capacitor.config.json';
import { android } from '../tools/launcher.mjs';
import { INSTALLED } from './name';

const read = (f: string) => readFileSync(join(__dirname, '..', f), 'utf8'), app = (f: string) => read(`android/app/${f}`);
const all = (t: string, r: RegExp) => [...t.matchAll(r)].map((m) => m[1]);

/** Proposed; it can never change after the first upload to Play. docs/play/README.md says if Pedro has said yes. */
const ID = 'com.apcanario.rstr';

test('one package name, in each place where Android and the plugin read it', () => {
  expect(config.appId).toBe(ID);
  const gradle = app('build.gradle'), names = app('src/main/res/values/strings.xml');
  expect(gradle).toContain(`namespace = "${ID}"`);
  expect(gradle).toContain(`applicationId "${ID}"`);
  expect(names).toContain(`name="package_name">${ID}<`);
  expect(names).toContain(`name="custom_url_scheme">${ID}<`);
  const at = ID.replaceAll('.', '/');
  for (const dir of [`src/main/java/${at}`, `src/test/java/${at}`]) {
    const files = readdirSync(join(__dirname, '..', 'android/app', dir));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) expect(app(`${dir}/${f}`), f).toMatch(new RegExp(`^package ${ID.replaceAll('.', '\\.')};\n`));
  }
  expect(read('docs/play/README.md')).toContain(ID);
});

test('the name under the icon is the installed name, in small letters', () => {
  expect(config.appName).toBe(INSTALLED);
  const names = app('src/main/res/values/strings.xml');
  for (const n of ['app_name', 'title_activity_main']) expect(names).toContain(`name="${n}">${INSTALLED}<`);
});

test('the version comes from package.json, the code from VERSION_CODE, and Play gets the target that it asks for', () => {
  expect(app('build.gradle')).toMatch(/versionName webVersion\n/);
  expect(app('build.gradle')).toMatch(/versionCode buildCode\n/);
  expect(app('build.gradle')).toContain('System.getenv("VERSION_CODE")');
  expect(read('android/variables.gradle')).toMatch(/compileSdkVersion = 36\n\s*targetSdkVersion = 36\n/);
});

test('one right, INTERNET, and no backup', () => {
  const m = app('src/main/AndroidManifest.xml');
  expect(all(m, /<uses-permission[^>]* android:name="([^"]+)"/g)).toEqual(['android.permission.INTERNET']);
  expect(m).toContain('android:allowBackup="false"');
});

test('the launcher icons are the icon of the page (node tools/launcher.mjs)', () => {
  for (const [f, text] of Object.entries(android(read('public/icon.svg')))) expect(read(f), f).toBe(text);
});

test('the app is dark behind the page, as the page is', () => {
  const ground = /html, body \{[^}]*background: (#[0-9a-f]{6})/.exec(read('src/app/app.css'))![1];
  expect(config.android.backgroundColor).toBe(ground);
  expect(app('src/main/res/values/styles.xml')).toContain(`<color name="page">${ground}</color>`);
});

test('no build of the app without its fonts: tools/ready.py fetches them first, and a failed fetch stops it', () => {
  expect(JSON.parse(read('package.json')).scripts['build:android']).toBe('python3 tools/ready.py npm run build && cap sync android');
});

test('the page and the plugin have the same names', () => {
  const java = app(`src/main/java/${ID.replaceAll('.', '/')}/OutPlugin.java`), page = read('src/native.ts');
  expect(java).toContain('@CapacitorPlugin(name = "Out")');
  expect(page).toContain("NAME = 'Out'");
  expect(app(`src/main/java/${ID.replaceAll('.', '/')}/MainActivity.java`)).toContain('registerPlugin(OutPlugin.class);');
  for (const m of new Set(all(page, /call\('(\w+)'/g))) expect(java, m).toMatch(new RegExp(`@PluginMethod\\s+public void ${m}\\(PluginCall call\\)`));
  // the folder that the share sheet may read from
  expect(java).toContain('getCacheDir(), "out"');
  expect(app('src/main/res/xml/file_paths.xml')).toContain('<cache-path name="out" path="out/" />');
});
