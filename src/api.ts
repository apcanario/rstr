/** window.__rstr: the hook the tools use (spec 4). */
import { PALETTES } from './data/palettes';
import { BH_TRACK, HEAVY_TRACK, POMO_TRACK, VAPOR_TRACK } from './engine/parts/shared/track';
import { libraryPalette, pickerList, shelfOf, SHELVES, type Shelf } from './data/palettes/library';
import { filterable } from './engine/elements';
import { GRAPHICS } from './engine/graphics';
import { FORMATS } from './engine/formats';
import { choosePairing, render, resolvePairing, scene } from './engine';
import { CORE_FONTS, faceKey, JP_FACES, namedFaces, PAIRINGS, VOICES, weightsOffered, type Voice } from './data/pairings';
import { atEveryWeight, available, bundledFaces, coreFailures, ensure, ensureJp, isKeyLoaded, jpRegistered, loadedFamilies, pairingById } from './fonts';
import { hasJp } from './engine/japanese';
import { fontCss } from './engine/scene';
import { JP_TEST_CHARS, jpSpec, runJapanese } from './engine/proof';
import type { Drawn } from './app/App';
import type { Scene } from './engine/scene';
import { check } from './engine/invariants';
import { candidate, solve, unloadedFaces } from './engine/layout';
import { browserMeasure } from './engine';
import { clumsyOf, runAngles, runAxis, runPunk, runFields, runTiles, runEightLayers, runLibrary, layerMix, runLayers, pickForGraphic, picksOf, runAdvanced, runBrutalWidth, runCropped, runIndependence, runNeoLines, runInvariants, runTune, runVariety, runWeights, specs, type Opts, runMoods, runMoodIndependence, moodSpecs, type MoodOpts } from './engine/proof';
import { moodLayout, offersFor } from './engine/mood';
import { HIDDEN_NAMES, RECIPES, hiddenIn } from './data/moods';
import { STYLES } from './engine/styles';
import type { Format } from './engine/formats';
import { bench, outlineProof, copierProof, photoCopier, photoPixels, photoShows, treatBench, finishProof, chromeProof, ghostShows, graphicLeak, knockLeak, pixelHash } from './engine/pixels';
import { labelsOf, markOverlaps } from './engine/marks';
import { clearTreated, paint } from './engine/paint';
import { thumb } from './engine';
import { withStyle } from './app/state';
import { migrate, type Spec, type StyleId } from './engine/spec';
import { advancedOf } from './engine/advanced';
import type { Control } from './engine/controls';
import { photoOf, registerPhoto, registeredIds, testPicture, gridSize } from './engine/photo';
import { decodePhoto, testBlob } from './engine/photoload';
import { storedIds } from './photos';
import { storedLogos } from './logos';
import { logoOf, registerLogo, registeredLogos } from './engine/logo';
import { dirtySvg, gradientSvg, pngFromPixels, svgLogo, testPngPixels, testSvg } from './engine/logoload';
import { cleanSvg } from './engine/svg';
import { LOGO_TEST } from './data/palettes/system';
import { parseHex } from './engine/colour';
import { logoPixels, logoSharp } from './engine/pixels';
import { clearTints, tintCount } from './engine/logodraw';
import { logoNeed } from './engine/export';
import { exportDims, type Size } from './engine/formats';
import { exportName, forgetFailures, makeExport, photoNeed, photoNeeds, workingSizes, type FileKind, type Limits } from './engine/export';
import { exportBench, exportPaths, scaleProof, shares, stripsSame, tilePhotoLeak, zoomProof } from './engine/pixels';
import { seedCode } from './engine/spec';
import { finishStats } from './engine/finishstats';
import { swissBefore22 } from './engine/parts/graphics/swiss';
import { brutalBefore22 } from './engine/parts/graphics/brutal';
import { graphicCanvas, graphicTime, type Roles3 } from './engine/graphicsheet';

/** Every tool call lays out the way the app does: with the wanted pairing only if its fonts are loaded (spec 6). */
const useOf = (spec: Spec) => resolvePairing(spec, available);
const resolve = (spec: Spec) => useOf(spec);

/** What the app gives the tools beyond the engine: set the design as a tap would, read its saved state, hash the stage. */
export interface AppHooks {
  load: (raw: unknown) => void;
  state: () => { spec: Spec; back: Spec[]; kept: Spec[]; locks: Record<string, boolean> };
  stage: () => string;
  fileName: (raw: unknown, f: Format, size: Size, bleed: boolean, k: FileKind) => string;
  /** The full-size preview (R28): whether it is open, its state, a zoom set as a pinch would, the hash of its 1x pixels. */
  preview: { open: () => boolean; state: () => unknown; zoomTo: (z: number, fx: number, fy: number) => Promise<boolean>; base: () => string };
}

/** R32: the Japanese runs of a Scene whose characters the browser does not have loaded in the run's font. */
const jpUnloadedOf = (sc: Scene): string[] => sc.items.flatMap((i) => (i.kind === 'text' && i.font.jp ? i.runs.filter((r) => hasJp(r.s) && !document.fonts.check(fontCss(i.font, 40), r.s)).map((r) => `${i.slot} ${i.part}: ${r.s}`) : []));

export function installApi(ready: Promise<void>, current: () => Spec, view: { idle: () => Promise<void>; drawn: () => Drawn | null; current: () => boolean; app: AppHooks }) {
  const api = {
    ready,
    spec: () => structuredClone(current()),
    /** Resolves when the stage has drawn the current spec (after any wait for fonts). */
    async idle(ms = 15000) {
      const t0 = performance.now();
      for (;;) {
        await view.idle();
        if (view.current() || performance.now() - t0 > ms) return view.current();
        await new Promise((r) => setTimeout(r, 20));
      }
    },
    drawn: () => view.drawn(),
    app: view.app,
    migrate: (raw: unknown) => migrate(raw),
    /** Paint a Scene as it is, at 1x (R36: the mirror of the centred family, read on pixels). */
    paintScene: (ctx: CanvasRenderingContext2D, sc: Scene) => paint(ctx, sc),
    scene: (raw: unknown) => { const s = migrate(raw); return scene(s, browserMeasure(), useOf(s)); },
    solve: (raw: unknown) => { const s = migrate(raw); const r = solve(s, browserMeasure(), useOf(s)); return { layout: r.scene.layout, pairing: r.scene.pairing, tried: r.tried, failures: r.failures }; },
    /** One candidate of solve alone (review R27 S6): the frame it built and the failures that stopped it. */
    candidate: (raw: unknown, k: number) => { const s = migrate(raw); return candidate(s, browserMeasure(), useOf(s), k); },
    check: (raw: unknown) => { const s = migrate(raw); return check(scene(s, browserMeasure(), useOf(s))); },
    render: (canvas: HTMLCanvasElement, raw: unknown) => { const s = migrate(raw); return render(canvas, s, null, useOf(s)); },
    /** Full-size export as a data URL. */
    exportImage(raw: unknown, type: 'image/jpeg' | 'image/png' = 'image/jpeg') {
      const spec = migrate(raw), c = document.createElement('canvas');
      render(c, spec, null, useOf(spec));
      const [w, h] = FORMATS[spec.format];
      return { url: c.toDataURL(type, 0.92), w, h };
    },
    /** Raw pixels of a render, for the determinism check. `fresh`: forget the kept treated photos first, so the photo is treated again (review R15 S2). */
    pixels(raw: unknown, fresh = false): string {
      if (fresh) clearTreated();
      const c = document.createElement('canvas'), s = migrate(raw);
      render(c, s, null, useOf(s));
      return pixelHash(c);
    },
    /** Marker-colour pixels of knocked-out graphics found inside text masks, with and without the offscreen layer. */
    knock: (raw: unknown) => { const s = migrate(raw); return { layer: knockLeak(s, false, useOf(s)), noLayer: knockLeak(s, true, useOf(s)) }; },
    /** Graphic pixels inside text masks where the Scene says none, or of a colour it did not declare (9.2 at the pixel level). */
    graphicLeak: (raw: unknown) => { const s = migrate(raw); return graphicLeak(s, useOf(s)); },
    /** R38 (spec 8.12): Tiles' photo read on pixels: whatever it paints lies inside its tile. */
    tilePhotoLeak: (raw: unknown) => { const s = migrate(raw); return tilePhotoLeak(s, useOf(s)); },
    /** R34 (spec 8.14): how much of the page is ground and how much is colour, as drawn. */
    shares: (raw: unknown) => { const s = migrate(raw); return shares(s, useOf(s)); },
    ghostShows: (raw: unknown) => { const s = migrate(raw); return ghostShows(s, useOf(s)); },
    /** R26: Brutalist's outlined lines against what is drawn under them, read on pixels (spec 8.3). */
    outline: (raw: unknown) => { const s = migrate(raw); return outlineProof(s, useOf(s)); },
    /** Row R7: a finish against Clean, text ink and contrast (spec 7.1). */
    finishProof: (raw: unknown) => { const s = migrate(raw); return finishProof(s, useOf(s)); },
    chromeProof: (raw: unknown) => { const s = migrate(raw); return chromeProof(s, useOf(s)); },
    /** Row R19 (spec 9.4): each finish against Clean at strength 1 (./engine/finishstats). */
    finishStats: (raw: unknown, fins?: Spec['finish'][]) => { const s = migrate(raw); return finishStats(s, useOf(s), fins); },
    /** Review bundle 3 M5: photocopy title words read in cells on the Clean render, copier pass included. */
    copierProof: (raw: unknown, wash = 0) => { const s = migrate(raw); return copierProof(s, useOf(s), wash); },
    /** The specs a proof run walks, for the pixel checks the tools run spec by spec. */
    specs: (o: Opts) => [...specs(o)],
    /** Row R7: marks on text, and micro labels that say more than the spec holds (spec 7.2). Both must be empty. */
    marks: (raw: unknown) => { const s = migrate(raw); const sc = scene(s, browserMeasure(), useOf(s)); return { overlaps: markOverlaps(sc), badLabels: labelsOf(sc, s).filter((l) => !l.ok), labels: labelsOf(sc, s).length, marks: sc.items.filter((i) => i.kind === 'graphic' && i.layer === 'mark').length }; },
    /** Row R7: one render timed by stage, plus its JPEG encode (ms). */
    bench: (raw: unknown) => { const s = migrate(raw); return bench(s, useOf(s)); },
    /** Row R22: one library graphic alone, for its contact sheet (a JPEG data URL), and its 1080 x 1920 draw time (ms). */
    graphic: {
      names: () => Object.keys(GRAPHICS),
      params: (name: string) => GRAPHICS[name].params,
      image(name: string, params: Record<string, number>, P: Roles3, w = 1080, h = 1440) {
        const c = graphicCanvas(name, params, P, w, h), out = document.createElement('canvas');
        out.width = w; out.height = h;
        (out.getContext('2d') as CanvasRenderingContext2D).drawImage(c as CanvasImageSource, 0, 0);
        return out.toDataURL('image/jpeg', 0.9);
      },
      time: (name: string, params: Record<string, number>, P: Roles3, n?: number) => graphicTime(name, params, P, n),
      /**
       * For the smoke's Glitch comparison with the R7 build only (as R21 pins the pairings): the Swiss and Brutalist
       * lists the graphic stream picks from as they were before R22 (`true`: SWISS_GRAPHICS_R5 and BRUTAL_GRAPHICS_R8,
       * by name), or as built (`false`), in this page. No exported list is changed (review R22 M1). Never called by the app.
       */
      before22(on: boolean) {
        swissBefore22(on);
        brutalBefore22(on);
      },
    },
    /** Row R7: the Style tab's four tile renders for a spec, timed (ms each), drawn as the app draws them. */
    tiles(raw: unknown, w = 160): number[] {
      const s = migrate(raw), out: number[] = [];
      for (const id of ['swiss', 'pomo', 'brutal', 'vapor'] as StyleId[]) {
        // as the app draws them: Clean, whatever the finish (review R7 S3)
        const x = { ...withStyle(s, id), finish: 'clean' as const }, c = document.createElement('canvas'), t0 = performance.now();
        thumb(c, x, w, useOf(x));
        out.push(performance.now() - t0);
      }
      return out;
    },
    /** Row R10: the Advanced controls of a design, by tab, as the app draws them (spec 10.3), its colours and its warning. */
    advanced: (raw: unknown) => {
      const s = migrate(raw), sc = scene(s, browserMeasure(), useOf(s)), a = advancedOf(s, sc, (t) => scene(t, browserMeasure(), { pairing: sc.pairing }));
      const plain = (c: Control) => ({ id: c.id, kind: c.kind, label: c.label, facet: c.facet, where: c.where, options: c.kind === 'choice' ? c.options : undefined, min: c.kind === 'range' ? c.min : undefined, max: c.kind === 'range' ? c.max : undefined });
      return { tabs: Object.fromEntries(Object.entries(a.tabs).map(([t, l]) => [t, l.map(plain)])), colours: a.colours, warn: sc.colourWarn ?? [] };
    },
    /** Row R14 (spec 8.9, 9.4): test photos and the photo's proofs. */
    photo: {
      /**
       * Register a test photo with its picture (testPicture, drawn at a grid size, decoded as the app decodes a kept photo).
       * `mark`: its numeral (n + 1) and a tint drawn over it, so the contact sheets tell test photos apart (review R39 M5).
       */
      async test(id: string, w: number, h: number, seed = 1, mark?: { n: number }) {
        const [gw, gh] = gridSize(w, h);
        const blob = await testBlob(gw, gh, testPicture(gw, gh, seed), mark);
        const p = await decodePhoto(id, blob);
        // the picture is drawn at its grid size; layout reads it as the size asked for
        registerPhoto({ ...p, w, h, held: true });
        return { id, w, h };
      },
      /** Whether a photo is ready to draw, and its pixel size. */
      info: (id: string) => { const p = photoOf(id); return p ? { w: p.w, h: p.h, img: !!p.img } : null; },
      /** Ids of the photos decoded in memory now (review R14 S4: only the current design's and the shown Kept page's). */
      registered: () => registeredIds(),
      /** Ids of the photos kept on this phone (IndexedDB). */
      stored: () => storedIds(),
      /** How much of the photo's box shows, read on pixels (review R14 S1). */
      shows: (raw: unknown) => { const s = migrate(raw); return photoShows(s, useOf(s)); },
      /** Text over the photo read on pixels (spec 9.4), at an export size (R16: 3x over a full-size photo). */
      pixels: (raw: unknown, size: Size = '1x') => { const s = migrate(raw); return photoPixels(s, useOf(s), size); },
      /** Register a test photo decoded from its full-size picture (R16, Carried R16 from R14: not the grid-sized decode). */
      async full(id: string, w: number, h: number, seed = 1) {
        const blob = await testBlob(w, h, testPicture(w, h, seed));
        const p = await decodePhoto(id, blob);
        registerPhoto({ ...p, held: true });
        return { id, w: p.w, h: p.h };
      },
      /** Text over the photo read in cells with the photocopy copier pass on (R15, Carried R15 from R14). */
      copier: (raw: unknown) => { const s = migrate(raw); return photoCopier(s, useOf(s)); },
      /** The treatment's time on the photo's box, and the whole render (R15). */
      treatTime: (raw: unknown) => { const s = migrate(raw); return treatBench(s, useOf(s)); },
    },
    /** Row R31 (spec 8.10, 9.4): test logos and the logo's proofs. */
    logo: {
      /**
       * Register a test logo (held): 'svg' the red and blue SVG, 'dirty' the same holding a script, a foreignObject,
       * event attributes and outside references, cleaned as the app cleans an import; 'gradient' an SVG with a gradient;
       * 'png' a flat red and blue PNG, kept and decoded as the app keeps one; 'square' the same, as wide as it is high. Returns what the app would know of it.
       */
      async test(kind: 'svg' | 'dirty' | 'gradient' | 'png' | 'square', id: string) {
        const [a, b] = LOGO_TEST;
        let d;
        let cleaned: string | undefined;
        if (kind === 'square') d = await pngFromPixels(id, 400, 400, testPngPixels(400, 400, parseHex(a), parseHex(b)));
        else if (kind === 'png') d = await pngFromPixels(id, 680, 200, testPngPixels(680, 200, parseHex(a), parseHex(b)));
        else if (kind === 'dirty') { cleaned = cleanSvg(dirtySvg(a, b)).svg; d = svgLogo(id, cleaned); }
        else d = svgLogo(id, kind === 'gradient' ? gradientSvg(a, b) : cleanSvg(testSvg(a, b)).svg);
        registerLogo({ ...d, held: true });
        return { id, kind: d.kind, w: d.w, h: d.h, colours: d.colours, all: d.all, map: d.map, shapes: d.svg?.shapes.length ?? 0, cleaned };
      },
      /** An SVG text cleaned as the app cleans an import: what is stored, and what was taken out. */
      clean: (text: string) => cleanSvg(text),
      /** The SVG texts of the test logos, as files the app could import (the screens test uses them). */
      files: () => { const [a, b] = LOGO_TEST; return { svg: testSvg(a, b), dirty: dirtySvg(a, b), gradient: gradientSvg(a, b) }; },
      info: (id: string) => { const d = logoOf(id); return d ? { kind: d.kind, w: d.w, h: d.h, colours: d.colours, map: d.map } : null; },
      registered: () => registeredLogos(),
      /** Drop every tinted PNG copy (review R31 M6: the determinism read draws the second time from no cache); and how many are kept. */
      clearTints: () => clearTints(),
      tints: () => tintCount(),
      stored: () => storedLogos(),
      /** The logo read on pixels (spec 9.4): colours, transparency, contrast. */
      pixels: (raw: unknown) => { const s = migrate(raw); return logoPixels(s, useOf(s)); },
      /** The A3 logo's edges against the title's (`wrong`: the logo as a scaled bitmap, the test of the test). */
      sharp: (raw: unknown, wrong = false) => { const s = migrate(raw); return logoSharp(s, useOf(s), wrong); },
      need: (raw: unknown, size: Size) => { const s = migrate(raw); return logoNeed(s, useOf(s), size); },
    },
    /** Row R16 (spec 10.1): export sizes, files, strips, the bleed and the honest failure. */
    export: {
      dims: (f: Format, size: Size, bleed = false) => exportDims(f, size, bleed),
      name: (raw: unknown, size: Size, bleed: boolean, k: FileKind) => { const s = migrate(raw); return exportName(seedCode(s.seeds), s.format, exportDims(s.format, size, bleed).w, k); },
      /** One file made as the app makes it: its type, pixels as the browser decodes it, and its first bytes (base64). */
      async make(raw: unknown, size: Size, bleed: boolean, k: FileKind, lim: Limits = {}, force?: 'strips' | 'strips-png') {
        const s = migrate(raw);
        try {
          const m = await makeExport(s, useOf(s), size, bleed, k, lim, force);
          const im = await createImageBitmap(m.blob), dec = [im.width, im.height];
          im.close();
          const head = new Uint8Array(await m.blob.slice(0, 4096).arrayBuffer());
          let bin = '';
          for (const b of head) bin += String.fromCharCode(b);
          return { ok: true, w: m.w, h: m.h, type: m.blob.type, bytes: m.blob.size, how: m.how, ms: m.ms, strips: m.strips, decoded: dec, head: btoa(bin) };
        } catch (e) { return { ok: false, error: String((e as Error).message ?? e), largest: (e as { largest?: Size | null }).largest ?? null }; }
      },
      /** The whole file as a data URL (the sheets). */
      async url(raw: unknown, size: Size, bleed: boolean, k: FileKind) {
        const s = migrate(raw), m = await makeExport(s, useOf(s), size, bleed, k);
        return await new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.readAsDataURL(m.blob); });
      },
      working: (raw: unknown, k: FileKind, sizes: Size[], bleed: boolean, lim: Limits = {}) => workingSizes(migrate(raw).format, k, sizes, bleed, lim),
      stripsSame: (raw: unknown, size: Size, rows = 512, only?: number[]) => { const s = migrate(raw); return stripsSame(s, useOf(s), size, rows, only); },
      paths: (raw: unknown, size: Size, bleed = false) => { const s = migrate(raw); return exportPaths(s, useOf(s), size, bleed); },
      scale: (raw: unknown, size: Size, wrong = false) => { const s = migrate(raw); return scaleProof(s, useOf(s), size, wrong); },
      bench: (raw: unknown, size: Size, bleed: boolean, k: FileKind, force?: 'strips' | 'strips-png') => { const s = migrate(raw); return exportBench(s, useOf(s), size, bleed, k, force); },
      photoNeed: (raw: unknown, size: Size) => { const s = migrate(raw); return photoNeed(s, useOf(s), size); },
      photoNeeds: (raw: unknown, size: Size) => { const s = migrate(raw); return photoNeeds(s, useOf(s), size); },
      /** The pixel hash of a file as made and decoded (review R16 M3: the 1x PNG against the stage's own hash). */
      async hash(raw: unknown, size: Size, k: FileKind = 'png') {
        const s = migrate(raw), m = await makeExport(s, useOf(s), size, false, k);
        const im = await createImageBitmap(m.blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
        const c = document.createElement('canvas');
        c.width = im.width; c.height = im.height;
        (c.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D).drawImage(im, 0, 0);
        im.close();
        return pixelHash(c);
      },
      /** R28: the preview's zoomed canvas against the same rows exported whole at that zoom, and the title's edges. */
      zoom: (raw: unknown, z: number, y0: number) => { const s = migrate(raw), c = document.querySelector('[data-testid="preview-sharp"]') as HTMLCanvasElement; return zoomProof(s, { pairing: (view.drawn()?.pairing) ?? useOf(s).pairing }, c, z, y0); },
      /** Forget the sizes that failed this session (review R16 S2). */
      forget: () => forgetFailures(),
    },
    /** Palette ids of a style, in list order. */
    palettes: (style: StyleId) => PALETTES[style].map((p) => p.id),
    /** A palette's form in a mode, role by role (the palettes sheet draws its swatches, review R24 S5). */
    form: (style: StyleId, id: string, mode: 'light' | 'dark') => { const p = PALETTES[style].find((x) => x.id === id); return p ? p[mode] : null; },
    /** The palette library (spec 5.1, R29): its shelves, a shelf's palettes (id, name, tags), a palette's completed form, the picker's list. */
    library: {
      shelves: () => [...SHELVES],
      shelf: (s: Shelf) => shelfOf(s).map((p) => ({ id: p.id, name: p.name, tags: p.tags, source: p.source })),
      form: (id: string, mode: 'light' | 'dark') => libraryPalette(id)?.[mode] ?? null,
      picker: (style: StyleId, any: boolean, shelf: Shelf | null = null) => pickerList(style, any, shelf),
    },
    /** Moods (spec 10.4, R30): the recipes, a design with a mood's draw written in, the proposed palettes, the names Simple never shows. */
    moods: {
      recipes: () => structuredClone(RECIPES),
      layout: (raw: unknown) => moodLayout(migrate(raw)),
      offers: (raw: unknown) => offersFor(migrate(raw)),
      hidden: () => [...HIDDEN_NAMES],
      /** The names Simple never shows in each text, a font family's own name left out (Bebas Neue). */
      hiddenIn: (texts: string[]) => texts.map(hiddenIn),
      specs: (o: MoodOpts) => [...moodSpecs(o)],
    },
    /** The graphics a style lists, what its Elements filter switches (spec 8.0, R24). */
    elements: (style: StyleId) => filterable(STYLES[style].parts.graphics),
    /** Ids and names of a style's palettes and pairings, for the longest-name checks on the controls. */
    /** A text layer list of the 9.2 run over layers (spec 8.6, R17), for the sheets and the smoke run. */
    layerMix: (i: number) => layerMix(i),
    names: (style: StyleId) => ({ palettes: PALETTES[style].map((p) => ({ id: p.id, name: p.name })), pairings: PAIRINGS[style].map((p) => ({ id: p.id, name: p.name })) }),
    proof: {
      invariants: (o: Opts) => runInvariants(browserMeasure(), o, resolve),
      /** R32 (spec 9.4): Japanese titles, mixed and all Japanese, across or vertical (`runJapanese`). */
      japanese: (o: Parameters<typeof runJapanese>[1]) => runJapanese(browserMeasure(), o, resolve),
      /** R32: spec i of the Japanese run, for the sheet and the pixel checks. */
      jpChars: () => JP_TEST_CHARS,
      jpSpec: (style: StyleId, format: Format, i: number, o?: Parameters<typeof jpSpec>[3]) => jpSpec(style, format, i, o),
      /** R34: 9.2 and De Stijl's own rules (spec 8.14) over a proof run. */
      fields: (o: Opts) => runFields(browserMeasure(), o, resolve),
      /** R35: 9.2 and Constructivist's own rules (spec 8.15) over a proof run. */
      angles: (o: Opts) => runAngles(browserMeasure(), o, resolve),
      /** R36: 9.2 and Art Deco's own rules (spec 8.16) over a proof run. */
      axis: (o: Opts) => runAxis(browserMeasure(), o, resolve),
      /** R37: Punk / Zine's rules and 9.2 (spec 8.17), real fonts. */
      punk: (o: Opts) => runPunk(browserMeasure(), o, resolve),
      /** R38: 9.2 and Tiles' own rules (spec 8.12) over a proof run. */
      tiles: (o: Opts) => runTiles(browserMeasure(), o, resolve),
      eightLayers: (o: Parameters<typeof runEightLayers>[1]) => runEightLayers(browserMeasure(), o, resolve),
      /** 9.2 over text layers (spec 8.6, R17): layer lists of 1 to 8 in every mix of levels. */
      layers: (o: Parameters<typeof runLayers>[1]) => runLayers(browserMeasure(), o, resolve),
      /** Row R10 (review R10 S3): every Advanced value and colour edit of each design through 9.2, real fonts. */
      advanced: (o: Opts) => runAdvanced(browserMeasure(), o, resolve),
      /** Review bundle 4 M5: Brutalist title lines at the full width with the real faces. */
      brutalWidth: (o: Opts) => runBrutalWidth(browserMeasure(), o, resolve),
      /** R26: the cropped title through its waiver of rule 1 and the 60% glyph rule, real fonts (spec 8.3). */
      cropped: (o: Opts) => runCropped(browserMeasure(), o, resolve),
      /** R29: 9.2 with library palettes picked under the Any style switch, real fonts (spec 5.1, 10.3). */
      library: (o: Parameters<typeof runLibrary>[1]) => runLibrary(browserMeasure(), o, resolve),
      /** R30 (spec 9.4): 9.2 for mood designs, and 9.3 with a mood set, real fonts. */
      moods: (o: MoodOpts) => runMoods(browserMeasure(), o, resolve),
      moodIndependence: (o: MoodOpts) => runMoodIndependence(browserMeasure(), o, resolve),
      /** Neo's titles on four lines with the real fonts (review R27 S2). */
      neoLines: (o: Opts) => runNeoLines(browserMeasure(), o, resolve),
      /** R21 (spec 10.3 `type.weight`): 9.2 at every title weight offered, real fonts. */
      weights: (o: Parameters<typeof runWeights>[1]) => runWeights(browserMeasure(), o, resolve),
      /** The title weights any display family of the style offers (one weights call per weight, so a run reports as it goes). */
      weightList: (style: StyleId) => [...new Set(PAIRINGS[style].flatMap((p) => weightsOffered(p.display.family)))].sort((a, b) => a - b),
      picks: (style: StyleId) => picksOf(style),
      independence: (o: Opts) => runIndependence(browserMeasure(), o, resolve),
      /** The three variety tests of spec 8.0 for one style in one format. */
      variety: (style: StyleId, format: Format, n?: number, pick?: Partial<Spec['pick']>) => runVariety(browserMeasure(), style, format, n, resolve, pick),
      /** The dialects a style has (Postmodern: ice cream, photocopy), for the per-dialect variety runs. */
      dialects: (style: StyleId) => STYLES[style].parts.layout.dialects ?? [],
      /** The tuning pass (row R5): n shuffles across the formats and the ones flagged as likely clumsy. */
      tune: (style: StyleId, n?: number) => runTune(browserMeasure(), style, n, resolve),
      /** The tuning rules on one spec: what clumsyOf flags in it (empty if nothing). */
      clumsy: (raw: unknown) => { const s = migrate(raw); return clumsyOf(solve(s, browserMeasure(), resolve(s)).scene, s); },
      /** Library graphics a style draws, with their parameter ranges: what the range-end checks walk. */
      graphics: (style: StyleId) => {
        const st = STYLES[style];
        return [...st.parts.ground.uses, ...st.parts.graphics.uses].map((name) => ({ name, motif: st.motifs.includes(name), pick: pickForGraphic(style, name), params: GRAPHICS[name].params }));
      },
    },
    /** R20: the title's tracking ranges of Brutalist Heavy, Postmodern ice cream, Vaporwave and Bauhaus Dessau (spec 10.3 Type), in ems. */
    trackRanges: () => ({ HEAVY: HEAVY_TRACK, POMO: POMO_TRACK, VAPOR: VAPOR_TRACK, DESSAU: BH_TRACK }),
    fonts: {
      pairings: (style: StyleId) => PAIRINGS[style].map((p) => p.id),
      /** Wait for a pairing's fonts (at most ms): true if they all loaded. */
      // with every role a dialect may draw (R25: Programme's and Now's labels, Now's narrow and wide), so the tools load
      // what any dialect asks for and no design is drawn with the default for want of one of them
      ensure: (id: string, ms?: number) => { const p = pairingById(id)!; return ensure({ ...p, draws: (['labels', 'narrow', 'wide', 'plain', 'plainBold', 'script', 'cut'] as const).filter((r) => p[r]) }, ms); },
      available: (id: string) => available(pairingById(id)!),
      /** R21: wait for a pairing's fonts at every title weight its family offers; the weights that did not load. */
      ensureWeights: async (id: string, ms?: number) => {
        const style = (Object.keys(PAIRINGS) as StyleId[]).find((s) => PAIRINGS[s].some((p) => p.id === id));
        if (!style || !STYLES[style].parts.type.titleWeight) return [];
        const out: number[] = [];
        for (const p of atEveryWeight(pairingById(id)!)) if (!(await ensure(p, ms))) out.push(p.display.weight);
        return out;
      },
      /** R21: the bundle's faces by key (fonts/gf/manifest.json), or null where there is none. */
      bundled: () => bundledFaces(),
      /** R21: every face each pairing names, drawn roles and data roles, by key (what the bundle must hold). */
      named: (id: string) => namedFaces(pairingById(id)!),
      /** A face of the bundled core set (public/fonts, not the bundle). */
      isCore: (key: string) => CORE_FONTS.some((c) => faceKey(c) === key),
      wanted: (raw: unknown) => choosePairing(migrate(raw)).id,
      loaded: () => loadedFamilies(),
      coreFailures: () => coreFailures(),
      /** R32: wait for the fonts of a design, its Japanese voice for its own characters included (what the app waits for). */
      ensureSpec: (raw: unknown, ms?: number) => ensure(choosePairing(migrate(raw)), ms),
      /** R32: load every Japanese voice at every weight for these characters (the tools' preload for the Japanese run). */
      ensureJp: async (chars: string, ms = 60000) => (await Promise.all(JP_FACES.map((j) => ensureJp(j, chars, ms)))).every(Boolean),
      /** R32: the voice a pairing takes, and a voice's family (spec 8.11). */
      voiceOf: (id: string) => pairingById(id)!.jp,
      voiceFamily: (v: Voice) => VOICES[v].family,
      /** R32: the Japanese faces registered so far (none until a design holds Japanese). */
      jpRegistered: () => jpRegistered(),
      /** R32: the Japanese runs of a Scene whose characters the browser does not have loaded in the run's font (must be empty). */
      jpUnloaded: (sc: Scene): string[] => jpUnloadedOf(sc),
      /**
       * Faces a Scene used or measured that are not loaded: must always be empty (spec 6). A Japanese face is asked about
       * the Scene's own characters too (review R32 M7: one loaded slice is not the slices its characters need).
       */
      unloaded: (sc: Scene): string[] => [...unloadedFaces(sc, isKeyLoaded), ...jpUnloadedOf(sc)],
    },
  };
  (window as unknown as { __rstr: typeof api }).__rstr = api;
  return api;
}
