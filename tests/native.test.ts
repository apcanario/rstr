// Save and Share in the Android app, with a stand-in for the app that is as strict as OutPlugin.java and OutFiles.java.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { native, PIECE } from '../src/native';

// named so that a change of the page runs the last test here (the gate follows imports); never called
export const page = () => import('../src/main');

interface Asked { files: { name: string; type: string; bytes: number }[] }
function app(old = false) {
  const there = new Map<string, number[]>([['the export before.jpg', [1]]]), calls: string[] = [];
  const whole = (o: Asked) => o.files.forEach((f) => { if (there.get(f.name)?.length !== f.bytes) throw new Error(`${f.name} is not whole`); });
  const does: Record<string, (o: any) => unknown> = {
    begin: () => there.clear(),
    write: (o) => {
      const f = there.get(o.name) ?? [];
      if (f.length !== o.offset) throw new Error('not the next piece');
      there.set(o.name, [...f, ...Uint8Array.from(atob(o.data), (c) => c.charCodeAt(0))]);
    },
    save: (o) => { whole(o); return { saved: !old }; },
    share: (o) => whole(o),
  };
  const nativePromise = async (plugin: string, method: string, o: object): Promise<unknown> => { expect(plugin).toBe('Out'); calls.push(method); return does[method](o); };
  return { there, calls, does, Capacitor: { PluginHeaders: [{ name: 'Out' }], nativePromise } };
}
const bytes = (n: number) => Uint8Array.from({ length: n }, (_, i) => (i * 7) % 256);
const poster = (n: number, name = 'a.jpg') => new File([bytes(n)], name, { type: 'image/jpeg' });

test('a browser has no app, and an app without the plugin is none', () => {
  expect(native({})).toBeNull();
  expect(native({ Capacitor: { nativePromise: async () => {} } })).toBeNull();
  expect(native({ Capacitor: { PluginHeaders: [{ name: 'SystemBars' }], nativePromise: async () => {} } })).toBeNull();
  expect(native({ Capacitor: { PluginHeaders: [{ name: 'Out' }] } })).toBeNull();
});

test('a piece has whole groups of three bytes', () => expect(PIECE % 3).toBe(0));

test.each([0, 1, 6, 7, 20])('each byte of a file of %i arrives, in pieces, and only the files of this export are in its folder', async (n) => {
  const a = app();
  expect(await native(a, 6)!.save([poster(n), poster(5, 'b.png'), poster(13, 'c.webp')])).toBe(true);
  expect([...a.there.keys()]).toEqual(['a.jpg', 'b.png', 'c.webp']);
  expect(a.there.get('a.jpg')).toEqual([...bytes(n)]);
  expect(a.there.get('c.webp')).toEqual([...bytes(13)]);
  expect(a.calls.filter((c) => c === 'write').length).toBe(Math.max(1, Math.ceil(n / 6)) + 1 + 3);
});

test('one piece can be large', async () => {
  const a = app();
  await native(a)!.save([poster(100000)]);
  expect(a.there.get('a.jpg')).toEqual([...bytes(100000)]);
});

test('an Android that may not write into Downloads opens the share sheet, with the same files', async () => {
  const a = app(true);
  expect(await native(a)!.save([poster(9), poster(5, 'b.png')])).toBe(false);
  expect(a.calls).toEqual(['begin', 'write', 'write', 'save', 'share']);
});

test('Share opens the sheet and saves nothing', async () => {
  const a = app();
  await native(a)!.share([poster(9), poster(5, 'b.png')]);
  expect(a.calls).toEqual(['begin', 'write', 'write', 'share']);
});

test('a file that is not whole is refused', async () => {
  const a = app(), write = a.does.write;
  a.does.write = (o) => { if (o.offset !== 6) write(o); }; // the second piece is lost
  await expect(native(a, 6)!.save([poster(12)])).rejects.toThrow('a.jpg is not whole');
  await expect(native(a, 6)!.share([poster(18)])).rejects.toThrow('not the next piece');
  expect(await native(a, 6)!.save([poster(6)])).toBe(true); // the next export begins again
});

test('what the app refuses is an error, not a poster that is lost in silence', async () => {
  const a = app();
  a.Capacitor.nativePromise = async () => { throw new Error('no room'); };
  await expect(native(a)!.save([poster(9)])).rejects.toThrow('no room');
  await expect(native(a)!.share([poster(9)])).rejects.toThrow('no room');
});

test('Save and Share of the page go through the app, and a browser is as it was (node tests/front/native.mjs)', () => {
  const r = spawnSync(process.execPath, [join(__dirname, 'front', 'native.mjs')], { encoding: 'utf8' });
  expect(r.status, r.stdout + r.stderr).toBe(0);
}, 1_200_000);
