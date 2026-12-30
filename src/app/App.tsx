/**
 * The frame of spec 10.1 and Simple mode of 10.2: header, stage, format, locks, panel, action row, tab bar,
 * the Kept and Export sheets. State logic is pure and lives in ./state; drawing lives in the engine.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Fragment, type ComponentChildren } from 'preact';
import { installApi } from '../api';
import { choosePairing, render, scene as sceneOf, thumb, type Use } from '../engine';
import { fieldsSig, varietyKey } from '../engine/proof';
import { choosePalette, resolvePairing } from '../engine/layout';
import { pixelHash } from '../engine/pixels';
import { defaultPairing, facesOf, pairingOf } from '../data/pairings';
import { fontFiles, hasAxis, ownFamilies, ownFamily, ownId, ownName, shortName, type OwnFamily } from '../data/own';
import { addFonts, brotliWords, holdOwnFonts, onOwnChange, removeFont } from '../ownfonts';
import { missingOf, missingWords } from '../own/missing';
import { paletteName, pickerList, plainName, SHELF_LABEL, shelvesIn, type Shelf } from '../data/palettes/library';
import { ENERGY_LIST, RECIPES } from '../data/moods';
import { chipsFor, markDraws } from '../engine/mood';
import { available, coreFailures, ensure, isLoaded, onFontsChange } from '../fonts';
import { exportDims, FORMAT_LIST, FORMATS, SIZE_LABEL, type Format, type Size } from '../engine/formats';
import { exportName, ExportError, KIND_LABEL, makeExport, logoNeed, photoNeeds, photoShort, probeQueued, workingSizes, type FileKind, type Limits } from '../engine/export';
import { STYLES } from '../engine/styles';
import type { Scene } from '../engine/scene';
import { FACETS, MODULE_MAX, migrate, newSeed, newSeeds, seedCode, STYLE_ORDER, type Energy, type Facet, type Finish, type Level, type Marks, type Mood, type Spec, type StyleId, type TextLayer, LEVELS, MAX_LAYERS, leadsOf, LEVEL_SLOT } from '../engine/spec';
import { LOOK, NAME, type Door, type Part, type Place } from '../look';
import { DESK, DESK_ROWS } from './desk';
import { Lane } from './Lane';
import { fitAll } from './fit';
import { Icon, type IconName } from './icons';
import { FAMILY_ICON, optionIcon, TREAT_ICON } from './optionIcon';
import { Preview, type PreviewHooks } from './Preview';
import { oneOf, onPart, someOf } from './part';
import { Sheet as SheetPart } from './Sheet';
import { isTap } from './gesture';
import { Ahead, type Want } from '../ahead';
import { keepFocus } from './keepfocus';
import { designId, startWith, stepUnder, sumOf, TAB_KEY } from './start';
import { before, needed, sayNeeds } from './needs';
import { alone, designOpen, sayDesign } from './tabs';
import { threePairs, addKept, drop, idOf, joinKept, undrop, type Gone, addLayer, holdPhoto, withLogo, setLogo, infoText, layerText, moveLayer, newDesign, removeLayer, setLayerText, setLevel, toggleLayer, newCrop, openLink, addPhotoSlot, removePhotoSlot, setPhotoAt, setPhotoOf, usedLogoIds, usedPhotoIds, parseInfo, pushBack, reroll, restore, serialize, shuffleFresh, stepBack, STORE_KEY, withEnergy, withMood, withPhoto, withStyle, type Locks, type Saved } from './state';
import { addPhoto, ensurePhoto, prune, storedIds } from '../photos';
import { addLogo, ensureLogo, pruneLogos, storedLogos } from '../logos';
import { firstMap, logoOf, type LogoPlace, type LogoSize, type LogoTarget } from '../engine/logo';
import { drawnPhotoIdsOf, PHOTO_MAX, photoOf, photosOf, releasePhotos } from '../engine/photo';
import { advancedOf, type Advanced } from '../engine/advanced';
import { apply, editedForm, human, read, setColour, stepChoice, treatControls, treatmentControl, type Control, withOwnFont, type DesignColour, type Value } from '../engine/controls';
import { logoThumb, releaseLogos } from '../engine/logodraw';
import { LogoRefused } from '../engine/svg';
import { BLACK_ID, LOGO_BLACK, LOGO_WHITE, WHITE_ID } from '../data/palettes/system';
import type { GraphicItem } from '../engine/scene';
import { FAMILIES } from '../engine/elements';
import { TREATMENT_LABEL, treatmentsFor, treatOffered, type Treatment } from '../engine/treat';
import { focusAt, photoThumb } from '../engine/photothumb';
import { canShare, save as saveFile } from '../engines/file-out.js';
import { native } from '../native';

/** What the stage drew: the pairing asked for, the one used, and the note (spec 6). */
export interface Drawn {
  wanted: string; pairing: string; note: string;
  /** A font of the pairing had not come in 4 s: draw again when it does. The two names do not say it: they are the same where only
   *  a weight of the default pairing is late (item 030), or the Japanese voice (review R32 S6). */
  late?: boolean;
}

type Tab = 'mood' | 'style' | 'text' | 'look' | 'layout' | 'graphic' | 'type' | 'colour' | 'photo';
/** Simple's five tabs (spec 10.2, R30) and Advanced's seven (10.3). */
const SIMPLE_TABS: Tab[] = ['mood', 'text', 'photo', 'colour', 'look'];
const ADV_TABS: Tab[] = ['style', 'layout', 'graphic', 'type', 'colour', 'text', 'photo'];
type Sheet = null | Door;
type Kind = FileKind;

const FACET_LABEL: Record<Facet, string> = { layout: 'Layout', colour: 'Colour', graphic: 'Graphic', type: 'Type' };
const REROLL_LABEL: Record<Facet, string> = { layout: 'New layout', colour: 'New colours', graphic: 'New graphic', type: 'New type' };
/** A segmented option: its value, its label and its icon (spec 10.1, R30: every option of a segmented row carries one). */
type Opt<T extends string> = [T, string, IconName];
const FINISHES: Opt<Finish>[] = [['clean', 'Clean', 'clean'], ['grain', 'Grain', 'grain'], ['grunge', 'Grunge', 'grunge'], ['vhs', 'VHS', 'vhs'], ['glitch', 'Glitch', 'glitch']];
const MARKS: Opt<Marks>[] = [['off', 'Off', 'off'], ['light', 'Light', 'marksLight'], ['full', 'Full', 'marksFull']];
const MODES: Opt<'light' | 'dark'>[] = [['light', 'Light', 'light'], ['dark', 'Dark', 'dark']];
const FORMAT_ICON: Record<Format, IconName> = { '1:1': 'f11', '3:4': 'f34', '9:16': 'f916', A: 'fA' };
const SIZE_ICON: Record<Size, IconName> = { '1x': 'x1', '2x': 'x2', '3x': 'x3', print: 'print' };
const KIND_ICON: Record<Kind, IconName> = { jpeg: 'jpeg', png: 'png', webp: 'webp' };
const ENERGY_ICON: Record<Energy, IconName> = { soft: 'soft', bold: 'bold', wild: 'wild' };
/** What a screen reader hears of a level: the form of Data stands in its empty field. */
const LEVEL_SAID = (l: Level): string => (l === 'data' ? 'Data' : LEVEL_NAME[l]);
/** The six levels of spec 8.6: the row's level button (short) and the field's name. */
const LEVEL_SHORT: Record<Level, string> = { headline: 'Head', subhead: 'Sub', body: 'Body', label: 'Label', caption: 'Cap', data: 'Data' };
const LEVEL_NAME: Record<Level, string> = { headline: 'Headline', subhead: 'Subhead', body: 'Body', label: 'Label', caption: 'Caption', data: 'Data (Label: value · …)' };
const KEPT_PAGE = 6;
/** A panel row two rows tall (review bundle 13 M5): `paged` gives it two rows' height and counts it as two. */
interface Span2 { span2: true; node: ComponentChildren }
const span2 = (node: ComponentChildren): Span2 => ({ span2: true, node });
const isSpan2 = (r: unknown): r is Span2 => typeof r === 'object' && r !== null && (r as Span2).span2 === true;
/** The rows of one choice (row 4 of docs/plans/rstr-1/map.md): one choice has one parent, so `paged` keeps them on one page. `of` draws the rows from `from` up to `to`, with that parent round them. */
interface Together { together: number; of: (from: number, to: number) => ComponentChildren }
const isTogether = (r: unknown): r is Together => typeof r === 'object' && r !== null && typeof (r as Together).together === 'number';
/** A control of the panel with its name, for a look that shows the names (src/look.ts, `panel`). Rows with one `id` are one control. The pages show the row alone. */
interface Named { id: string; name: string; row: ComponentChildren | Span2 | Together }
const named = (id: string, name: string, row: Named['row']): Named => ({ id, name, row });
const isNamed = (r: unknown): r is Named => typeof r === 'object' && r !== null && 'row' in r && 'id' in r;
type PanelRow = ComponentChildren | Span2 | Together | Named;
/** What a part is called in the menu. */
const MENU_WORD: Partial<Record<Part, string>> = { mode: 'Mode', advanced: 'Mode', kept: 'Kept', full: 'Look at it in full', seed: 'Seed', fonts: 'Your own fonts', privacy: 'Privacy policy', keep: 'Keep', export: 'Export', back: 'Back', shuffle: 'Shuffle' };
/** Screens this tall hold four 48 px rows in the panel; the same query sets the panel's height in app.css. */
const TALL = '(min-height: 760px)';

/** A choice with this many options or fewer is a row of segments; more is a stepper (spec 10.1: 48 px each). */
const SEG_MAX = 4;
/** At most this many switches share a row: three, so none is shortened at 360 wide and nine fill three rows (review R10 M8). */
const PER_ROW = 3;
/** At most this many swatches share a row: five, so a design's colours stay on one page (5 x 48 + 4 x 6 px fits at 360 wide; review R10 M7). */
const SWATCH_ROW = 5;
const chunk = <T,>(l: T[], n: number): T[][] => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n));
/** A range value as the row shows it: a whole number, or three significant figures (review R10 M2: 0.025 read 0.03). */
const num = (v: number, step: number) => (step >= 1 ? String(Math.round(v)) : String(Number(v.toPrecision(3))));
/** A log range's slider runs over these many steps in log space (review R10 M2). */
const LOG_STEPS = 1000;
const same = (a: Spec, b: Spec) => JSON.stringify(a) === JSON.stringify(b);
/** Names of spec 10.1: rstr-<seed>-<format>-<width>.<ext>, the width the file's own (bleed included). */
export const fileName = (s: Spec, f: Format, size: Size, bleed: boolean, k: Kind) => exportName(seedCode(s.seeds), f, exportDims(f, size, bleed && size === 'print').w, k, NAME.replace(/[^\w-]+/g, '-'));
const KINDS: Opt<Kind>[] = (['jpeg', 'png', 'webp'] as Kind[]).map((k) => [k, KIND_LABEL[k], KIND_ICON[k]]);
/**
 * The tools act as a phone with a canvas limit (spec 10.1, the honest failure): ?maxpx=<pixels>; or one whose
 * encoder fails over a size it can draw (review R16 S2): ?failenc=<pixels>.
 */
const LIMITS: Limits = (() => {
  try {
    const q = new URLSearchParams(location.search), v = Number(q.get('maxpx')), e = Number(q.get('failenc'));
    return { ...(v > 0 ? { maxArea: v } : {}), ...(e > 0 ? { failEncodeAbove: e } : {}) };
  } catch { return {}; }
})();
const px = (w: number, h: number) => `${w}×${h}`;
/** The export sheet's lines shrink no smaller than this, then shorten (review R16 S4). */
const INFO_MIN = 11;

/** A colour as a round swatch, the icon of a colour option (spec 10.1: every option carries an icon; R31's Logo page). */
const Dot = ({ c }: { c: string }) => <svg viewBox="0 0 24 24" aria-hidden="true" class="dot"><circle cx="12" cy="12" r="8" style={{ fill: c }} /></svg>;
const cap1 = (w: string) => w[0].toUpperCase() + w.slice(1);
const TARGET_LABEL: Record<LogoTarget, string> = { ink: 'Ink', accent: 'Accent', ground: 'Ground', accent2: 'Accent 2', accent3: 'Accent 3', [WHITE_ID]: cap1(WHITE_ID), [BLACK_ID]: cap1(BLACK_ID) };

/** The words of a design, for a screen reader. */
const wordsOf = (s: Spec): string => s.text.filter((l) => l.on).map(layerText).filter(Boolean).join('. ') || 'no text';

/** A label that shrinks to fit (to `min` px at the least, if given), then shortens (spec 10.1). Its text is set by fitAll, never by Preact. */
const L = ({ t, c, min }: { t: string; c?: string; min?: number }) => <span class={c ? `fit ${c}` : 'fit'} data-fit={Object.hasOwn(LOOK.words, t) ? LOOK.words[t] : t} data-fit-min={min} />;

/**
 * Spec 6: layout waits for the pairing's fonts; if they have not arrived in 4 s, the style's default pairing
 * draws, a note says so, and the spec keeps the pairing asked for.
 */
async function fontsFor(ready: Promise<void>, spec: Spec): Promise<{ use: Use; drawn: Drawn }> {
  await ready;
  const want = choosePairing(spec), def = defaultPairing(spec.style);
  const ok = available(want) || (await ensure(want));
  // only the Japanese voice is missing (review R32 S6): the default pairing's voice would be missing too, so the pairing
  // asked for draws, its Japanese in whatever face the browser has, and the note names the Japanese font
  const latin = !ok && facesOf(want).every(isLoaded);
  const notes: string[] = [];
  // a person's own font that is not on this phone, or not any more (spec 6.1): the design keeps its name, and the note
  // says what draws in its place
  const own = ownName(spec.pick.pairing), gone = !!own && (want.id !== ownId(ownFamily(own)?.name ?? '') || (!ok && !latin));
  if (gone) notes.push(`${shortName(own)} is not on this phone: ${(ok || latin ? want : def).name} in its place`);
  if (latin) notes.push('Japanese font offline');
  else if (!ok && !gone) notes.push(`${want.name} offline · ${def.name}`);
  const failed = coreFailures();
  if (failed.length) notes.push(`Bundled font failed: ${failed.join(', ')}`);
  const use = ok || latin ? want.id : def.id;
  return { use: { pairing: use }, drawn: { wanted: want.id, pairing: use, note: notes.join(' · '), ...(ok ? {} : { late: true }) } };
}

/**
 * Spec 6: offline, prefer a type seed whose pairing's fonts are already here. Keeps the seed when its pairing
 * is available, the app is online, or Type is locked; else draws new type seeds until one resolves to an
 * available pairing (every style's default is core, so one always exists).
 */
function preferAvailable(s: Spec, typeLocked = false): Spec {
  if (typeLocked || navigator.onLine || s.pick.pairing || available(choosePairing(s))) return s;
  let next = s;
  for (let i = 0; i < 1000 && !available(choosePairing(next)); i++) next = markDraws(s, { ...s, seeds: { ...s.seeds, type: newSeed() } });
  return next;
}

/** The files that are made before the tap (../ahead). Not while the app is developed: there it is not one bundle. */
const AHEAD = new Ahead(import.meta.url, typeof document === 'undefined' ? '' : new URL(import.meta.env.BASE_URL, document.baseURI).href, (globalThis.navigator?.hardwareConcurrency ?? 1) >= 4 ? 2 : 1);

/** The ids of every picture on the phone. */
const stored = async (): Promise<string[]> => [...await storedIds(), ...await storedLogos()];

/** The saved state as this tab last read or wrote it: another text in the storage is of another tab. */
let lastRaw: string | null = null;
/** The sum of the text that this tab goes on from (./start). `theirs`: the design of another open tab, which was in the storage at the start. `asFound`: nothing changed since the start. */
let wrote: string | undefined, theirs: Spec | null = null, asFound = false;

function load(open: boolean): Saved {
  let raw: string | null = null, own: string | null = null;
  try { raw = localStorage.getItem(STORE_KEY); } catch { raw = null; }
  try { own = sessionStorage.getItem(TAB_KEY); } catch { /* blocked */ }
  lastRaw = raw;
  const q = new URLSearchParams(location.search).get('s');
  // the design now lives in the saved state; a reload must not reopen the link's design over it
  if (q !== null) history.replaceState(null, '', location.pathname + location.hash);
  // a new design in Simple starts with mood Clean, energy Bold (spec 10.4)
  const start = startWith(raw, own, open, () => newDesign(newSeeds())), saved = openLink(start.saved, q);
  theirs = start.theirs; wrote = start.sum; asFound = !!theirs && saved === start.saved;
  return saved;
}

/** Text on the field while it is typed; follows the spec when the spec changes from elsewhere (Back, Kept). */
function Field({ layer, onText }: { layer: TextLayer; onText: (id: string, v: string) => void }) {
  const data = layer.level === 'data';
  const value = layerText(layer);
  const [draft, setDraft] = useState(value);
  const shown = data ? (infoText(parseInfo(draft)) === value ? draft : value) : value;
  const onInput = (e: Event) => {
    const el = e.target as HTMLInputElement;
    // Data has room for three pairs: a fourth is not taken, typed or pasted, or the field would show what no poster draws
    const v = data ? threePairs(el.value) : el.value;
    if (v !== el.value) el.value = v;
    setDraft(v); onText(layer.id, v);
  };
  const props = { class: 'field', value: shown, 'data-field': layer.id, 'data-level': layer.level, 'aria-label': LEVEL_SAID(layer.level), placeholder: LEVEL_NAME[layer.level], onInput, spellcheck: false };
  return layer.level === 'headline' ? <textarea rows={1} {...props} /> : <input type="text" {...props} />;
}

/** A panel with fixed height and page chips when a tab does not fit one page (spec 10.1). */
/** Whether a media query matches, kept current. */
function useMedia(q: string): boolean {
  const [on, setOn] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const m = matchMedia(q), f = () => setOn(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, [q]);
  return on;
}

function Panel({ tab, pages, page, setPage }: { tab: Tab; pages: ComponentChildren[]; page: number; setPage: (n: number) => void }) {
  const p = Math.max(0, Math.min(page, pages.length - 1));
  return (
    <div class="panel" data-testid="panel" id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
      <div class="page" data-page={p}>{pages[p]}</div>
      {pages.length === 2 && (
        <div class="chips" role="group" aria-label="Pages">
          {pages.map((_, i) => <button class={i === p ? 'chip on' : 'chip'} aria-pressed={i === p} aria-label={`Page ${i + 1}`} data-chip={i} onClick={() => setPage(i)}><L t={String(i + 1)} /></button>)}
        </div>
      )}
      {/* three pages or more (Postmodern's Look tab on a short screen): one 48 px stepper, so the rows keep their
          width (review R6 E2); a tap goes to the next page, round to the first */}
      {pages.length > 2 && (
        <div class="chips" role="group" aria-label="Pages">
          <button class="chip step on" aria-label={`Page ${p + 1} of ${pages.length}, next page`} data-step={p} data-pages={pages.length} onClick={() => setPage((p + 1) % pages.length)}><L t={`${p + 1}/${pages.length}`} /></button>
        </div>
      )}
    </div>
  );
}

/** `open`: another tab has the design of the storage open while this one starts (./start). */
export function App({ ready, open = false }: { ready: Promise<void>; open?: boolean }) {
  const init = useRef<Saved | null>(null);
  init.current ??= load(open);
  /** The control of each tab that a look with names shows (src/look.ts). */
  const [control, setControl] = useState<Partial<Record<Tab, string>>>({});
  const [doc, setDoc] = useState<{ spec: Spec; back: Spec[] }>({ spec: init.current.spec, back: init.current.back });
  const [kept, setKept] = useState<Spec[]>(init.current.kept);
  const [locks, setLocks] = useState<Locks>(init.current.locks);
  const [advanced, setAdvanced] = useState(init.current.advanced);
  // Simple opens on Mood, Advanced on Style (spec 10.2, 10.3)
  const [tab, setTab] = useState<Tab>(init.current.advanced ? 'style' : 'mood');
  const [pages, setPages] = useState<Record<Tab, number>>({ mood: 0, style: 0, text: 0, look: 0, layout: 0, graphic: 0, type: 0, colour: 0, photo: 0 });
  /** Graphic tab: whose parameters are shown, of the graphics the design draws. */
  const [tune, setTune] = useState(0);
  // Colour tab (spec 10.3, R29): the Any style switch and the shelf filter of the palette picker; app state, not the spec
  const [anyStyle, setAnyStyle] = useState(false);
  const [shelf, setShelf] = useState<Shelf | null>(null);
  /** Text tab: the layer whose row shows its edit controls (Move up and down, Remove), or none. */
  const [editing, setEditing] = useState<string | null>(null);
  /** Text tab: the level the Add button adds. */
  const [addLevel, setAddLevel] = useState<Level>('body');
  const cutWords = useRef(new Map<string, { words: string; short: string }>());
  /** The layer just added or moved: the panel shows the page of its row, wherever the rows of the other layers move it, until the person turns the page or leaves the tab. */
  const [newLayer, setNewLayer] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  /** A hold in Kept ends with its sheet: nothing is deleted that is not in sight. */
  const closeSheet = useCallback(() => { clearTimeout(hold.current.t); calm(); late.current = null; AHEAD.rest(); setDropping(false); setSheet(null); if (LOOK.layer === 'door') setEditing(null); }, []);
  /** What was under the finger is gone: a second tap at the same place, for half a second, is not for what came there. */
  const calm = () => { quiet.current = performance.now() + 500; };
  const quiet = useRef(0), calmAt = useRef<[number, number]>([0, 0]), calmFor = useRef('');
  const isFor = (e: Event) => { const b = (e.target as Element).closest?.('[data-up], [data-down]') as HTMLElement | null; return b ? `${b.dataset.up} ${b.dataset.down}` : ''; };
  useEffect(() => {
    const down = (e: PointerEvent) => {
      // a tap at another place ends it
      if (performance.now() > quiet.current || Math.hypot(e.clientX - calmAt.current[0], e.clientY - calmAt.current[1]) >= 24) { quiet.current = 0; calmAt.current = [e.clientX, e.clientY]; calmFor.current = isFor(e); }
    };
    // but for the same arrow of the same layer, when it stayed under the finger
    const stop = (e: MouseEvent) => { if (!(calmFor.current && isFor(e) === calmFor.current) && performance.now() < quiet.current && e.detail > 0 && Math.hypot(e.clientX - calmAt.current[0], e.clientY - calmAt.current[1]) < 24) { e.preventDefault(); e.stopPropagation(); } };
    addEventListener('pointerdown', down, true); addEventListener('mousedown', stop, true); addEventListener('click', stop, true);
    return () => { removeEventListener('pointerdown', down, true); removeEventListener('mousedown', stop, true); removeEventListener('click', stop, true); };
  }, []);
  /** The full-size preview (spec 10.1, R28): open over the frame, with a history entry of its own for Android's back. */
  const [preview, setPreview] = useState(false);
  const previewRef = useRef(false);
  previewRef.current = preview;
  const previewHooks = useRef<PreviewHooks | null>(null);
  /** Where a pointer went down on the stage: a click opens the preview only if it hardly moved since. */
  const stageDown = useRef<[number, number] | null>(null);
  const [sizes, setSizes] = useState<Format[]>([init.current.spec.format]);
  const beforePrint = useRef<Format[] | null>(null);
  const [kind, setKind] = useState<Kind>('jpeg');
  const [size, setSize] = useState<Size>('1x');
  const [bleed, setBleed] = useState(false);
  const [expNote, setExpNote] = useState('');
  const [keptPage, setKeptPage] = useState(0);
  /** The bin of Kept is on: a tap on a picture deletes it. `lastDrop`: the next picture comes to the same place, so a double tap is one. */
  const [dropping, setDropping] = useState(false);
  const lastDrop = useRef({ t: 0, i: -1 });
  const [flash, setFlash] = useState<'' | 'copied' | 'copyfail' | 'kept'>('');
  const [saveNote, setSaveNote] = useState('');
  const tall = useMedia(TALL), desk = useMedia(DESK), mouse = useMedia('(pointer: fine)'), deskRows = DESK_ROWS.map(([h]) => useMedia(`(min-height: ${h}px)`));
  /** The rows that a page of the panel holds, and whether the tiles of a tab and the row under them stand on one page. */
  const perPage = desk ? DESK_ROWS[deskRows.indexOf(true)]?.[1] ?? 4 : tall ? 4 : 2, roomy = desk || tall, way = LOOK.panel[desk ? 'desk' : 'phone'];
  /** Bumped when a window of the desktop layout has its new size: the small pictures are drawn again for it. */
  const [sized, setSized] = useState(0);
  useEffect(() => {
    if (!desk) return;
    let t = 0;
    const f = () => { clearTimeout(t); t = window.setTimeout(() => setSized((n) => n + 1), 200); };
    addEventListener('resize', f);
    return () => { clearTimeout(t); removeEventListener('resize', f); };
  }, [desk]);
  const [busy, setBusy] = useState(false);
  /** Strips drawn of all, while a big export is made (review R16 M9). */
  const [making, setMaking] = useState<[number, number] | null>(null);
  /** Bumped when a size probed after the sheet painted (review R16 M6), so the sheet greys what cannot be made. */
  const [probed, setProbed] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [note, setNote] = useState('');
  const [scene, setScene] = useState<Scene | null>(null);
  /** Photo tab: '' idle, 'reading' while a photo is imported, 'failed' when the file could not be read. */
  const [photoState, setPhotoState] = useState<'' | 'reading' | 'failed'>('');
  /** The design's photos that are not on this phone (deleted, or a design from elsewhere), by id. */
  const [goneIds, setPhotoGone] = useState<string[]>([]);
  const fileIn = useRef<HTMLInputElement>(null);
  /** Which photo the file chooser fills (Tiles, R39): k, or -1 to add one in a new slot. */
  const fileSlot = useRef(0);
  /** Tiles' Photo tab (spec 10.3, R39): the slot shown, one per photo module. */
  const [slot, setSlot] = useState(0);
  /** Logo page (spec 8.10, 10.3): the same states for the logo's file, and the logo colour By colour is mapping now. */
  const [logoState, setLogoState] = useState<'' | 'reading' | 'failed' | 'large' | 'deep'>('');
  const [logoGone, setLogoGone] = useState(false);
  const [logoFrom, setLogoFrom] = useState(0);
  const logoIn = useRef<HTMLInputElement>(null);
  /** The person's own fonts (spec 6.1): bumped when the list changes; what the row says; the family whose row asks before it goes. */
  const [ownAt, setOwnAt] = useState(0);
  const [fontSaid, setFontSaid] = useState<{ t: string; warn: boolean } | null>(null);
  const [fontEdit, setFontEdit] = useState<string | null>(null);
  /** The families that go when the files that draw with them are made: their rows are gone at once. */
  const [fontGoes, setFontGoes] = useState<string[]>([]);
  const fontIn = useRef<HTMLInputElement>(null);
  /** The panel shows the page of the row that says how the add went, until the person turns the page or leaves the tab. */
  const [fontShow, setFontShow] = useState(false);
  /** A row that changed took the button with the focus with it, or put it off: the control that gets it, the first of these that is there. */
  const nextFocus = useRef<string[]>([]);
  useEffect(() => {
    const list = nextFocus.current;
    nextFocus.current = [];
    for (const q of list) { const el = document.querySelector<HTMLElement>(q); if (el && !(el as HTMLButtonElement).disabled) { el.focus(); return; } }
    keepFocus();
  });
  /** Strokes on the focus pad: each is a step of Back of its own. */
  const strokes = useRef(0);
  /** How many pages the Advanced Photo tab has before its Logo page. */
  const photoAdvN = useRef(0);
  const spec = doc.spec;

  const cv = useRef<HTMLCanvasElement>(null);
  const tiles = useRef<Partial<Record<StyleId, HTMLCanvasElement | null>>>({});
  /** The Mood tab's six live tiles (spec 10.2, R30). */
  const moodTiles = useRef<Partial<Record<Mood, HTMLCanvasElement | null>>>({});
  const keptCv = useRef<(HTMLCanvasElement | null)[]>([]);
  /** Passes of the Kept page drawn to the end (the smoke run waits on it, review R39 S1). */
  const [keptDrawn, setKeptDrawn] = useState(0);
  const docRef = useRef(doc);
  docRef.current = doc;
  /** What was deleted from Kept, for the other tabs (item 143). */
  const gone = useRef<Gone>(init.current.gone ?? {});
  /** The list as it is now: every change goes through `changeKept`, so one that comes before the next drawing is not lost. */
  const keptRef = useRef(kept);
  const changeKept = (next: Spec[]) => { keptRef.current = next; setKept(next); };
  const locksRef = useRef(locks);
  locksRef.current = locks;
  const drawn = useRef<Drawn | null>(null);
  const pending = useRef<Promise<void>>(Promise.resolve());
  const drawnSpec = useRef<Spec | null>(null);
  /** The Scene drawn from drawnSpec (review R12 M4: a locked Shuffle reads the photo's role from it, not a new solve). */
  const drawnScene = useRef<Scene | null>(null);
  const token = useRef(0);
  const lastKey = useRef<string | null>(null);
  /** A finger on a picture of Kept: `on` is the design under it when it came down; another tab can add one before it goes up. */
  const hold = useRef<{ t: number; fired: boolean; on?: Spec }>({ t: 0, fired: false });
  // review R14 S4: decoded photos stay in memory only for the current design; the rest are released after each draw
  // and read from the phone again when a design needs them. Review R39 S1: only the photos a design draws are decoded
  // (drawnPhotoIdsOf: every one in Tiles, the first elsewhere), and a Kept thumbnail's photos are released once it is
  // drawn; the thumbnails are drawn one at a time, and `keptShown` holds the photos of the one being drawn
  const keptShown = useRef<string[]>([]);
  // the logos of the Kept page shown (review R31 S6): kept decoded with the current design's, every other one released
  const keptLogos = useRef<(string | undefined)[]>([]);
  keptLogos.current = sheet === 'kept' ? kept.slice(keptPage * KEPT_PAGE, (keptPage + 1) * KEPT_PAGE).map((k) => k.logo?.id) : [];

  /** The photos and the logo of a design whose files are being made: a change of the design meanwhile does not release them. */
  const exported = useRef<{ photos: string[]; logo?: string }>({ photos: [] });

  const draw = (s: Spec): Promise<void> => {
    const my = ++token.current;
    // the design's photo is read from the phone before the design is drawn (spec 8.9); one not on this phone is drawn without
    // and so is its logo (spec 8.10): in Simple too, which has no logo control
    // every photo of a Tiles design (R39) is read first too; the hint speaks of the slot's own
    const ids = drawnPhotoIdsOf(s);
    const job = Promise.all([fontsFor(ready, s), Promise.all(ids.map((id) => ensurePhoto(id))), ensureLogo(s.logo?.id)]).then(([{ use, drawn: d }, has, hasLogo]) => {
      if (my !== token.current || !cv.current) return;
      // the font came after its 4 s and before the photo was read: nothing would tell of it any more (review of RS-4)
      if (d.late && available(choosePairing(s))) return draw(s);
      setPhotoGone(ids.filter((_, i) => !has[i]));
      setLogoGone(!!s.logo && !hasLogo);
      let sc: Scene | null = null;
      const paint = () => { sc = render(cv.current!, s, null, use); };
      const last = drawnSpec.current;
      LOOK.turn?.(cv.current, paint, !!last && (last.style !== s.style || FACETS.some((f) => last.seeds[f] !== s.seeds[f])));
      if (!sc) paint();
      sc = sc! as Scene;
      releasePhotos([...ids, ...keptShown.current, ...exported.current.photos]);
      releaseLogos([s.logo?.id, ...keptLogos.current, exported.current.logo]);
      drawn.current = d;
      drawnSpec.current = s;
      drawnScene.current = sc;
      const unfit = ownName(use.pairing) && sc.pairing !== use.pairing ? `${shortName(ownName(use.pairing)!)} does not fit here: ${defaultPairing(s.style).name} in its place` : '';
      setNote([d.note, unfit, ...missingOf(sc, s.text.map(layerText).join(' ')).map(missingWords)].filter(Boolean).join(' · '));
      setScene(sc);
    });
    pending.current = job;
    return job;
  };

  /** A change to the design: the design before it goes onto Back. Typing in one field is one step. */
  const commit = (f: (s: Spec) => Spec, key: string | null = null) => {
    setDoc((d) => {
      const n = f(d.spec);
      if (same(n, d.spec)) return d;
      const merge = key !== null && lastKey.current === key;
      lastKey.current = key;
      return { spec: n, back: merge ? d.back : pushBack(d.back, d.spec) };
    });
  };
  const goBack = () => {
    lastKey.current = null;
    // the last step: Back is off then, and the focus goes to its neighbour
    if (docRef.current.back.length === 1 && document.activeElement?.matches('[data-testid=back]')) nextFocus.current = ['[data-testid=shuffle]'];
    setDoc(stepBack);
  };
  // the preview takes a history entry, so Android's back gesture (popstate) closes it and does not leave the app;
  // Close goes back through the same entry
  // one step back for one opening: more taps on Close before popstate comes would leave the app
  const leaving = useRef(false);
  const openPreview = () => {
    if (previewRef.current || !loaded) return;
    history.pushState({ rstrPreview: true }, '');
    leaving.current = false;
    setPreview(true);
  };
  const closePreview = () => { if (previewRef.current && !leaving.current) { leaving.current = true; calm(); history.back(); } };
  useEffect(() => {
    // the zoomed draw is dropped first, so no band of it runs before the preview closes (bundle 11 S1)
    const f = () => { if (previewRef.current) { previewHooks.current?.cancel(); setPreview(false); } };
    addEventListener('popstate', f);
    // a new start while the preview was open: its step in the history goes, or the first way back does nothing
    if ((history.state as { rstrPreview?: boolean } | null)?.rstrPreview) history.back();
    return () => removeEventListener('popstate', f);
  }, []);
  // the session's recent shuffles (spec 8.0: no repeat of layout, transform, graphics and palette in 60; review R9 S1)
  const recentShuffles = useRef<string[]>([]);
  const shuffleKey = (s: Spec) => `${s.style}|${s.format}|${((sc) => varietyKey(sc.fields ? { ...sc, tiles: fieldsSig(sc) } : { ...sc, tiles: sc.tiles }))(sceneOf(s))}`;
  const doShuffle = () => commit((s) => {
    // Layout locked: the photo keeps the role it is drawn in (spec 8.9, Carried R12 from R17)
    // the Scene on the stage when it was drawn from this spec (review R12 M4), else one solve of it
    const drawnOf = (x: Spec) => (drawnSpec.current === x && drawnScene.current ? drawnScene.current : sceneOf(x, undefined, scene ? { pairing: scene.pairing } : {}));
    const held = locksRef.current.layout && s.photo ? holdPhoto(s, drawnOf(s)) : s;
    // a draw whose logo finds no room is drawn again, as a repeat is, so only a design pinned by hand loses its logo (review R31 S5)
    const noRoom = (x: Spec) => !!x.logo && !!logoOf(x.logo.id) && !sceneOf(x).logo?.drawn;
    const r = shuffleFresh(held, locksRef.current, recentShuffles.current, shuffleKey, undefined, noRoom);
    recentShuffles.current = r.recent;
    return preferAvailable(r.spec, locksRef.current.type);
  });
  const pickStyle = (id: StyleId) => commit((s) => preferAvailable(withStyle(s, id), locksRef.current.type));
  const set = (p: Partial<Spec>) => commit((s) => ({ ...s, ...p }));
  const onText = (id: string, v: string) => commit((s) => setLayerText(s, id, v), 'text:' + id);
  const keep = () => {
    const s = docRef.current.spec;
    gone.current = undrop(gone.current, s);
    changeKept(addKept(keptRef.current, s));
    setFlash('kept');
    setTimeout(() => setFlash(''), 1200);
  };
  const openKept = (s: Spec) => {
    calm();
    commit(() => s);
    setSheet(null);
  };
  // by the design and not by its place: another tab can add one while a finger holds
  const deleteKept = (s: Spec) => { gone.current = drop(gone.current, s); changeKept(keptRef.current.filter((x) => idOf(x) !== idOf(s))); };
  const dropKept = (s: Spec, i: number) => {
    if (performance.now() - lastDrop.current.t < 400 && lastDrop.current.i === i) return;
    lastDrop.current = { t: performance.now(), i };
    const left = kept.length - 1;
    if (!left) setDropping(false);
    nextFocus.current = left ? [`[data-kept="${Math.min(i, left - 1)}"]`, '[data-testid=kept-bin]'] : ['[data-testid=close]'];
    deleteKept(s);
  };
  const copySeed = () => {
    const show = (f: 'copied' | 'copyfail') => { setFlash(f); setTimeout(() => setFlash(''), 1200); };
    const w = navigator.clipboard?.writeText(seedCode(spec.seeds));
    if (!w) show('copyfail');
    else w.then(() => show('copied'), () => show('copyfail'));
  };

  /**
   * Export (spec 10.1): each chosen format at the chosen size, drawn at that size from the spec after its fonts and
   * photo (spec 4, 6), as files named rstr-<seed>-<format>-<width>. A size this phone cannot make is never made
   * smaller in silence: the sheet says so and offers the largest that works.
   */
  const files = async (s: Spec): Promise<File[]> => {
    const release = holdOwnFonts();
    exported.current = { photos: photosOf(s).map((p) => p.id), logo: s.logo?.id };
    try { return await makeFiles(s); } finally { release(); exported.current = { photos: [] }; }
  };
  /** `s` is the design at the tap: a Shuffle right after it does not change the file. */
  const makeFiles = async (s: Spec): Promise<File[]> => {
    const out: File[] = [];
    setExpNote('');
    const all = await wantsOf(s, FORMAT_LIST.filter((x) => sizes.includes(x))), far = all.filter((w) => !w.here);
    const took = AHEAD.take(far, (i, n) => setMaking([i, n]));
    try {
      // this phone cannot make one: said below, by the same call, in the order of the formats
      for (let h = took.help(); h; h = took.help()) {
        const w = far[h.i];
        h.give(await makeExport(w.spec, w.use, w.size, w.bleed, kind, LIMITS).then((m) => m.blob, () => null));
        await new Promise((r) => setTimeout(r, 0));
      }
      for (const w of all) {
      const { spec: one, use, size: z, bleed: b } = w, f = one.format;
      try {
        // made before the tap, or in the worker now; else here, and a size that this phone cannot make says so
        const blob = (w.here ? null : await took.files[far.indexOf(w)]) ?? (await makeExport(one, use, z, b, kind, LIMITS, undefined, (i, n) => setMaking([i, n]))).blob;
        setMaking(null);
        out.push(new File([blob], fileName(s, f, z, b, kind), { type: blob.type }));
      } catch (e) {
        // the largest size that works, the one that failed left out (review R16 S2)
        const largest = e instanceof ExportError ? e.largest : null;
        setMaking(null);
        // two lines, so neither is shortened at 360 wide; the size moves to the largest, so no sRGB line beside them
        setExpNote(`${(e as Error).message || 'Export failed'}${largest ? `\nLargest that works: ${SIZE_LABEL[largest]}` : ''}`);
        if (largest) setSize(largest);
        throw e;
      }
    } } finally { took.release(); }
    return out;
  };
  /** One file for each format: what decides its bytes, with its fonts and pictures ready. `here`: only the page can make it. */
  const wantsOf = async (s: Spec, formats: Format[]): Promise<(Want & { here: boolean })[]> => {
    const out: (Want & { here: boolean })[] = [];
    for (const f of formats) {
      const one = { ...s, format: f }, z: Size = size === 'print' && f !== 'A' ? '3x' : size;
      const { use, drawn: d } = await fontsFor(ready, one), photos: Record<string, boolean> = {};
      for (const id of drawnPhotoIdsOf(one)) photos[id] = await ensurePhoto(id);
      out.push({ spec: one, use, size: z, bleed: bleed && z === 'print', kind, font: fontFiles(use.pairing), limits: LIMITS, photos, logo: await ensureLogo(one.logo?.id), here: !!d.late && d.pairing === d.wanted });
    }
    return out;
  };
  // the files of the sheet, a moment after it opens or a choice changes, the smallest first
  const wasOpen = useRef(false);
  // a phone with room for it has the worker ready before the sheet opens the first time
  useEffect(() => {
    if (!loaded || ((navigator as { deviceMemory?: number }).deviceMemory ?? 0) < 4) return;
    const t = setTimeout(() => (typeof requestIdleCallback === 'function' ? requestIdleCallback(() => AHEAD.warm()) : AHEAD.warm()), 3000);
    return () => clearTimeout(t);
  }, [loaded]);
  useEffect(() => { AHEAD.clear(); }, [spec, ownAt]);
  useEffect(() => {
    if (sheet !== 'export' || !loaded) { AHEAD.want([]); wasOpen.current = false; return; }
    let on = true;
    const soon = wasOpen.current ? 250 : 0;
    wasOpen.current = true;
    const area = (f: Format) => FORMATS[f][0] * FORMATS[f][1], t = setTimeout(async () => {
      const list = (await wantsOf(spec, [...sizes].sort((a, b) => area(a) - area(b)))).filter((w) => !w.here);
      if (on) AHEAD.want(list);
    }, soon);
    return () => { on = false; clearTimeout(t); };
  }, [sheet, loaded, spec, sizes, size, bleed, kind, ownAt]);
  /** The Android app round this page, which saves and shares for it; null in a browser. */
  const app = native();
  const save = async () => {
    const s = docRef.current.spec, release = holdOwnFonts(); // from the tap on, not from the first file
    setBusy(true);
    await new Promise((r) => setTimeout(r, 30));
    try {
      const all = await files(s);
      if (app) {
        // no browser says here that a file has come, so the sheet does; before Android 10 the share sheet is open instead
        try { if (await app.save(all)) setExpNote(all.length > 1 ? `${all.length} files saved to Downloads` : 'Saved to Downloads'); } catch { setExpNote('Not saved. Is the phone full?'); }
      } else for (const file of all) {
        saveFile(file, 4000);
        await new Promise((r) => setTimeout(r, 150));
      }
    } catch { /* said on the sheet */ } finally { release(); setBusy(false); }
  };
  // Save and Share are off while they work, and an element that is off loses the focus: it comes back to Save, not to the page
  const saveBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (!busy && sheet === 'export' && document.activeElement === document.body) saveBtn.current?.focus(); }, [busy]);
  // a web view has no canShare, but the app has the share sheet
  const shares = !!app || canShare([new File([new Blob(['x'])], 'x.jpg', { type: 'image/jpeg' })]);
  /** The design and the choices of the sheet as they are now, in one word. */
  const asked = useRef('');
  asked.current = JSON.stringify([spec, sizes, size, bleed, kind]);
  /** Files that came too late for their tap: the next one shares them, if nothing of the choice changed. Those of a worker are there too, those that the page made only here. */
  const late = useRef<{ of: string; files: File[] } | null>(null);
  const share = async () => {
    const s = docRef.current.spec, of = asked.current;
    setBusy(true);
    try {
      const all = late.current?.of === of ? late.current.files : await files(s);
      late.current = null;
      setExpNote('');
      if (app) { try { await app.share(all); } catch { setExpNote('Not shared. Is the phone full?'); } return; }
      // not `share` of the engine file-out: it gives false both for a sheet that was closed and for a tap that came too late
      try { await navigator.share({ files: all }); } catch (e) {
        // the phone no longer took the tap for the share (Chrome: after about 5 s). The files are there for the next tap, but for
        // a choice that changed meanwhile
        if ((e as Error).name !== 'NotAllowedError' || asked.current !== of) throw e;
        late.current = { of, files: all };
        setExpNote('Files ready: tap Share again');
      }
    } catch { /* cancelled, or said on the sheet */ } finally { setBusy(false); }
  };

  useEffect(() => {
    installApi(ready, () => docRef.current.spec, {
      idle: () => pending.current,
      drawn: () => drawn.current,
      current: () => drawnSpec.current === docRef.current.spec,
      app: {
        load: (raw: unknown) => commit(() => migrate(raw)),
        state: () => structuredClone({ spec: docRef.current.spec, back: docRef.current.back, kept: keptRef.current, locks: locksRef.current }),
        stage: () => (cv.current && cv.current.width > 1 ? pixelHash(cv.current) : ''),
        fileName: (raw: unknown, f: Format, z: Size, b: boolean, k: Kind) => fileName(migrate(raw), f, z, b, k),
        preview: {
          open: () => previewRef.current,
          state: () => previewHooks.current?.state() ?? null,
          zoomTo: (z: number, fx: number, fy: number) => previewHooks.current?.zoomTo(z, fx, fy) ?? Promise.resolve(false),
          base: () => { const c = document.querySelector('[data-testid="preview-base"]') as HTMLCanvasElement | null; return c && c.width > 1 ? pixelHash(c) : ''; },
        },
      },
    });
    ready.then(() => setLoaded(true));
    // fonts that arrive after the 4 s wait: draw again with the pairing that was asked for
    return onFontsChange(() => {
      const d = drawn.current;
      if (d?.late && available(choosePairing(docRef.current.spec))) draw(docRef.current.spec);
    });
  }, []);
  useEffect(() => onOwnChange(() => setOwnAt((n) => n + 1)), []);
  useEffect(() => { if (loaded) draw(spec); }, [spec, loaded, ownAt]);

  useEffect(() => sayDesign(designId(spec)), [spec]);
  // the pictures of this tab are named where the clean-up of another tab can read it; first those that are here from before
  useEffect(() => { void before(stored).catch(() => undefined); }, []);
  useEffect(() => { const all = [doc.spec, ...doc.back]; sayNeeds([...usedPhotoIds(all), ...usedLogoIds(all)]); }, [doc]);
  // autosave: the design, Back steps, Kept, locks and the Simple/Advanced switch (spec 10.1)
  // Read again before each write: what another tab kept meanwhile is joined, not written over (item 143)
  const joined = useRef<{ kept: Spec[]; rest: unknown[] } | null>(null);
  useEffect(() => {
    const rest = [doc, locks, advanced], was = joined.current;
    joined.current = { kept, rest };
    // only the list of another tab came in: this tab, which may be behind the other, does not write its design over that one's
    if (was && was.kept === kept && was.rest.every((x, i) => x === rest[i])) return;
    const write = (back: Spec[]) => {
      const raw = localStorage.getItem(STORE_KEY);
      const mine = keptRef.current;
      let list = mine;
      if (raw !== null && raw !== lastRaw) {
        const j = joinKept({ kept: mine, gone: gone.current }, restore(raw, () => doc.spec));
        gone.current = j.gone;
        if (j.kept.length !== mine.length || j.kept.some((s, i) => idOf(s) !== idOf(mine[i]))) list = j.kept;
      }
      const text = serialize({ spec: doc.spec, back, kept: list, locks, advanced, gone: gone.current });
      if (text !== raw) localStorage.setItem(STORE_KEY, text);
      lastRaw = text; wrote = sumOf(text);
      if (list !== mine) { joined.current = { kept: list, rest }; changeKept(list); }
    };
    const own = () => { try { sessionStorage.setItem(TAB_KEY, JSON.stringify({ ...JSON.parse(serialize({ spec: doc.spec, back: doc.back, kept: [], locks, advanced })), sum: wrote })); } catch { /* the storage below is the one that counts */ } };
    // a start alone writes nothing over the design of a tab that is open: only a change does
    if (!was && asFound) return own();
    // the first change does write over it: where the tab that had it is gone by now, it is a step back here
    const over = theirs;
    if (over) { theirs = null; void designOpen(designId(over), false).then((open) => { if (!open) setDoc((d) => ({ ...d, back: stepUnder(d.back, over) })); }); }
    try {
      write(doc.back);
      setSaveNote('');
    } catch {
      // full or blocked: try once without the Back steps, and say what was not saved
      try {
        write([]);
        setSaveNote('Back steps not saved on this phone: storage full');
      } catch { setSaveNote('Not saved on this phone: storage full'); }
    }
    own();
  }, [doc, kept, locks, advanced]);

  // another tab wrote: its Kept comes into this one
  useEffect(() => {
    let t = 0;
    // read again, for a reading in the middle of its writes can be old, and leave its design as it is
    const heal = () => {
      if (!t) return;
      clearTimeout(t); t = 0;
      try {
        const raw = localStorage.getItem(STORE_KEY);
        if (raw === null) return;
        const theirs = restore(raw, () => docRef.current.spec), j = joinKept({ kept: keptRef.current, gone: gone.current }, theirs);
        if (j.lacks) localStorage.setItem(STORE_KEY, lastRaw = serialize({ ...theirs, kept: j.kept, gone: j.gone }));
      } catch { /* full: the next write here says so */ }
    };
    const f = (e: StorageEvent) => {
      if (e.key !== STORE_KEY || !e.newValue) return;
      // what this event brings, and what is there now: the one or the other can be the newer
      const came = joinKept({ kept: keptRef.current, gone: gone.current }, restore(e.newValue, () => docRef.current.spec));
      let raw: string = e.newValue;
      try { raw = localStorage.getItem(STORE_KEY) ?? raw; } catch { /* the event has it */ }
      const j = joinKept(came, restore(raw, () => docRef.current.spec));
      gone.current = j.gone;
      lastRaw = raw;
      // it wrote before it knew what is here: that is put in, when the other tab is quiet
      if (j.lacks) { clearTimeout(t); t = setTimeout(heal, 400) as unknown as number; }
      if (j.kept.length === keptRef.current.length && j.kept.every((s, i) => idOf(s) === idOf(keptRef.current[i]))) return;
      if (joined.current) joined.current = { ...joined.current, kept: j.kept };
      changeKept(j.kept);
    };
    addEventListener('storage', f);
    addEventListener('pagehide', heal);
    return () => { clearTimeout(t); removeEventListener('storage', f); removeEventListener('pagehide', heal); };
  }, []);

  // photos no design refers to any more (current, Back, Kept) leave the phone, a little after the last change; not while
  // another tab is open, whose design can hold one that this tab does not know
  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(async () => {
      if (!(await alone())) return;
      // and what is stored: the design and the steps of a tab that was closed a moment ago
      let all = [doc.spec, ...doc.back, ...kept];
      try { const r = restore(localStorage.getItem(STORE_KEY), () => doc.spec); all = [...all, r.spec, ...r.back, ...r.kept]; } catch { /* blocked: there is no other */ }
      // every photo of each (R39: a Tiles design's further photos too, kept through a style change), and logos (spec 8.10) the same way
      const photos = usedPhotoIds(all), logos = usedLogoIds(all);
      // and what a tab needs that the phone put away: its design is in no storage that this one can read (item 154)
      let others: Set<string>;
      try { others = await needed(stored); } catch { return; /* blocked: nothing is cleared unless it is sure */ }
      // and once more: a tab can have come while this one waited for the answers
      if (!(await alone())) return;
      prune(new Set([...photos, ...others])).catch(() => undefined);
      pruneLogos(new Set([...logos, ...others])).catch(() => undefined);
    }, 3000);
    return () => clearTimeout(t);
  }, [doc, kept, loaded]);

  // labels fit after every render and on resize
  /** Export as its key opens it, with the formats of the design that is there now. */
  const openExportRef = useRef(() => {});
  const shown = () => ({ spec, tab, door: sheet, advanced, desk, preview, locks, kept: kept.length, busy }), shownRef = useRef(shown);
  shownRef.current = shown;
  useLayoutEffect(() => { LOOK.drawn(shown()); fitAll(); });
  useEffect(() => LOOK.start({ shown: () => shownRef.current(), open: (d) => (d === 'export' ? openExportRef.current() : d ? setSheet(d) : closeSheet()) }), []);
  useEffect(() => {
    const f = () => fitAll();
    addEventListener('resize', f);
    ready.then(f);
    return () => removeEventListener('resize', f);
  }, []);

  // style tiles: small live renders of the current design in each style, one per frame after the stage
  useEffect(() => {
    if (!loaded || tab !== 'style' || sheet) return;
    let stop = false;
    const ids = [...STYLE_ORDER];
    const next = () => {
      const id = ids.shift();
      if (stop || !id) return;
      const c = tiles.current[id];
      if (c?.parentElement) {
        // a tile shows the style, not the finish: drawn Clean, so a tile never blocks the phone for a finish's
        // effect and guard (review R7 S3: Grunge tiles 0.6 to 1.1 s each under a 4x CPU throttle)
        const s = { ...(id === spec.style ? spec : withStyle(spec, id)), finish: 'clean' as const };
        const box = c.parentElement.getBoundingClientRect(), [W, H] = FORMATS[s.format];
        const w = Math.min(box.width, (box.height * W) / H) * devicePixelRatio;
        if (w > 1) thumb(c, s, w, resolvePairing(s, available));
      }
      setTimeout(next, 0);
    };
    // after 150 ms (Carried R7): tiles wait until a run of Shuffle taps pauses; the stop flag drops tiles of a
    // design already left
    const t = setTimeout(next, 150);
    return () => { stop = true; clearTimeout(t); };
  // the page too (R38: Tiles' tile is on the Style tab's second page)
  }, [spec, loaded, tab, sheet, pages.style, ownAt, desk, sized]);

  // mood tiles (spec 10.2, R30): each a small live render of the design in hand with that mood's draw written in, as a
  // tap would make it; drawn Clean, one per frame after the stage, as the style tiles are
  useEffect(() => {
    if (!loaded || advanced || tab !== 'mood' || sheet) return;
    let stop = false;
    const ids = RECIPES.map((r) => r.id);
    const next = () => {
      const id = ids.shift();
      if (stop || !id) return;
      const c = moodTiles.current[id];
      if (c?.parentElement) {
        const s = { ...(spec.pick.mood === id ? spec : withMood(spec, id)), finish: 'clean' as const };
        const box = c.parentElement.getBoundingClientRect(), [W, H] = FORMATS[s.format];
        const w = Math.min(box.width, (box.height * W) / H) * devicePixelRatio;
        if (w > 1) thumb(c, s, w, resolvePairing(s, available));
      }
      setTimeout(next, 0);
    };
    const t = setTimeout(next, 150);
    return () => { stop = true; clearTimeout(t); };
  }, [spec, loaded, tab, sheet, advanced, pages.mood, ownAt, desk, sized]);

  // Kept thumbnails of the page shown
  useEffect(() => {
    if (sheet !== 'kept' || !loaded) return;
    let stop = false;
    // one thumbnail at a time (review R39 S1): its photos are read from the phone (spec 8.9), it is drawn, and its photos
    // are released before the next, so at most one kept design's photos are decoded beside the current design's
    (async () => {
      for (let i = 0; i < KEPT_PAGE; i++) {
        const c = keptCv.current[i], s = kept[keptPage * KEPT_PAGE + i];
        if (stop) break;
        if (!c || !s) continue;
        const ids = drawnPhotoIdsOf(s);
        keptShown.current = ids;
        // and a person's own font from the phone (spec 6.1): no other pairing is waited for here
        const own = pairingOf(s.style, ownName(s.pick.pairing) && s.pick.pairing);
        await Promise.all([...ids.map((id) => ensurePhoto(id)), ensureLogo(s.logo?.id), ...(own ? [ensure(choosePairing(s))] : [])]);
        if (!stop && c.parentElement) {
          const box = c.parentElement.getBoundingClientRect(), [W, H] = FORMATS[s.format];
          thumb(c, s, Math.min(box.width - 8, ((box.height - 8) * W) / H) * devicePixelRatio, resolvePairing(s, available));
        }
        if (keptShown.current === ids) keptShown.current = [];
        releasePhotos([...drawnPhotoIdsOf(docRef.current.spec), ...keptShown.current, ...exported.current.photos]);
        releaseLogos([docRef.current.spec.logo?.id, ...keptLogos.current, exported.current.logo]);
      }
      if (!stop) setKeptDrawn((n) => n + 1);
    })();
    return () => { stop = true; };
  }, [sheet, kept, keptPage, loaded, desk, sized]);

  const keptPages = Math.max(1, Math.ceil(kept.length / KEPT_PAGE));
  useEffect(() => { if (keptPage >= keptPages) setKeptPage(keptPages - 1); }, [keptPages]);

  // what each lock holds now, from the drawn Scene
  const value = (f: Facet): string => {
    if (!scene) return '';
    // the layout the Scene drew, as the Graphic lock names its motif
    if (f === 'layout') return human(scene.frame) || 'Fallback';
    // Simple names no style (spec 10.2): a palette's plain name there
    if (f === 'colour') return (advanced ? paletteName(spec.style, scene.palette) : plainName(scene.palette, spec.style)) ?? '';
    // the display family only; the full pairing name belongs to the Type tab (R10)
    if (f === 'type') return choosePairing(spec).name.split(' / ')[0];
    const g = scene.items.filter((i) => i.kind === 'graphic').map((i) => (i as { name: string }).name);
    return human(g.find((n) => STYLES[spec.style].motifs.includes(n)) ?? g[0] ?? 'none');
  };

  const setPage = (n: number) => { setFontShow(false); setNewLayer(null); setPages((p) => ({ ...p, [tab]: n })); };
  /** To a page of the tab, or to a control where the look shows their names. */
  const goTo = (n: number, id: string) => { if (way === 'pages') return setPage(n); setControl((c) => ({ ...c, [tab]: id })); if (way === 'open') document.querySelector(`.panel [data-control="${id}"]`)?.scrollIntoView({ block: 'nearest' }); };
  // a segmented row: every option with its icon (spec 10.1, R30); `wide` sets icon and label side by side (the format
  // row, Light/Dark, the energy), else the icon sits over the label so five options keep their words at 360 wide;
  // `name` is for a screen reader
  const seg = <T extends string>(name: string, list: Opt<T>[], cur: T, on: (v: T) => void, attr: string, wide = false) => {
    const one = oneOf(name, list.map(([v]) => v), cur, on);
    return (
      <div class={wide ? 'seg wide' : 'seg'} {...one.row}>
        {list.map(([v, label, ic], i) => <button class={cur === v ? 'on' : ''} {...one.item(i)} {...{ [attr]: v }}><Icon n={ic} /><L t={label} /></button>)}
      </div>
    );
  };

  // four style tiles to a page (R38: Tiles, the fifth, on a page of its own: three rows did not fit the panel at 360 x 640)
  // a page is a choice of its own: a screen reader counts the tiles that are there
  // the desktop layout has room for eight
  const stylePages = chunk([...STYLE_ORDER], way !== 'pages' ? STYLE_ORDER.length : desk ? 8 : 4).map((ids) => ({ ids, one: oneOf('Style', ids, spec.style, pickStyle, { again: true }) })).map(({ ids, one }) => (
    <div class="tiles" {...one.row}>
      {ids.map((id, i) => (
        <button class={spec.style === id ? 'tile on' : 'tile'} {...one.item(i)} data-style={id}>
          <span class="thumb"><canvas ref={(c) => { tiles.current[id] = c; }} /></span>
          <span class="words"><L t={STYLES[id].name} c="name" /><L t={STYLES[id].blurb} c="blurb" /></span>
        </button>
      ))}
    </div>
  ));

  // a text layer's row (spec 8.6, 10.2, 10.3): its level (a tap steps to the next), its words and More, which turns
  // the row to its edit controls (in Advanced Up and Down, then on/off, Remove and Done) so the field keeps at least
  // 160 px at 360 (review R17 M2); a layer that is off shows its words dimmed; one the design cannot fit is flagged:
  // its level button filled and dotted, the level word kept at the row's size (review bundle 6 M7: " !" shrank it)
  /** Data takes three pairs: the words that it cuts come back when the level goes on, if nobody changed them there. */
  const onLevel = (l: TextLayer, next: Level) => {
    const now = layerText(l), was = l.level === 'data' ? cutWords.current.get(l.id) : undefined;
    if (next === 'data') cutWords.current.set(l.id, { words: now, short: infoText(parseInfo(now)) });
    commit((s) => setLevel(s, l.id, next, was?.short === now ? was.words : undefined));
  };
  /** Up and Down: the panel goes with the row, and so does the focus; a second tap at the place of the first is not for the row that came there. */
  const onMove = (id: string, by: -1 | 1) => {
    // at an end Done, and not the other arrow: one more Enter would move the layer back
    nextFocus.current = [`[data-${by < 0 ? 'up' : 'down'}="${id}"]`, `[data-done="${id}"]`];
    setNewLayer(id);
    calm();
    commit((s) => moveLayer(s, id, by));
  };
  const textRow = (l: TextLayer, i: number) => {
    const flagged = !!scene?.flagged?.includes(l.id);
    const next = LEVELS[(LEVELS.indexOf(l.level) + 1) % LEVELS.length];
    const door = LOOK.layer === 'door', lvl = !door && <button class="lvl" data-level-of={l.id} aria-label={`${LEVEL_SAID(l.level)}${flagged ? ', does not fit' : ''}: change to ${LEVEL_SAID(next)}`} data-warn={flagged ? '' : undefined} onClick={() => onLevel(l, next)}><L t={LEVEL_SHORT[l.level]} /></button>;
    const cls = (flagged ? 'slot layer flagged' : 'slot layer') + (editing === l.id ? ' editing' : '') + (l.on ? '' : ' off');
    if (editing === l.id && !door) return (
      <div class={cls} key={l.id} data-layer={l.id} data-flagged={flagged ? '' : undefined}>
        {!advanced && lvl}
        {advanced && <button class="icon up" data-up={l.id} aria-label="Move up" disabled={i === 0} onClick={() => onMove(l.id, -1)}><Icon n="prev" /></button>}
        {advanced && <button class="icon down" data-down={l.id} aria-label="Move down" disabled={i === spec.text.length - 1} onClick={() => onMove(l.id, 1)}><Icon n="prev" /></button>}
        <button class={l.on ? 'switch on' : 'switch'} role="switch" aria-checked={l.on} aria-label={`${LEVEL_SAID(l.level)} on`} data-layer-on={l.id} onClick={() => commit((s) => toggleLayer(s, l.id))}><i /></button>
        <button class="icon wide" data-remove={l.id} aria-label={`Remove ${LEVEL_SAID(l.level)}`} onClick={() => { const by = spec.text[i + 1] ?? spec.text[i - 1]; nextFocus.current = [...(by ? [`[data-more="${by.id}"]`] : []), '[data-more]', '[data-add]']; setEditing(null); commit((s) => removeLayer(s, l.id)); }}><Icon n="close" />{!advanced && <L t="Remove" />}</button>
        <button class="icon" data-done={l.id} aria-label="Done" onClick={() => { nextFocus.current = [`[data-more="${l.id}"]`]; setEditing(null); }}><Icon n="check" /></button>
      </div>
    );
    return (
      <div class={cls} key={l.id} data-layer={l.id} data-flagged={flagged ? '' : undefined}>
        {lvl}
        <Field key={l.id + l.level} layer={l} onText={onText} />
        <button class="icon" data-more={l.id} aria-label={`More for ${LEVEL_SAID(l.level)}${l.on ? '' : ', off'}${door && flagged ? ', does not fit' : ''}`} onClick={() => { setEditing(l.id); if (door) setSheet('layer'); }}><Icon n="more" /></button>
      </div>
    );
  };
  // add a layer, up to eight (spec 8.6): the level button steps through the six levels, Add adds one of it; the panel
  // turns to the page the new row is on. The rows have keys and Add is off with aria-disabled, so the focus stays on Add;
  // when Add is on the next page, it goes to the level of the new row
  const onAdd = (level: Level = addLevel) => {
    const now = docRef.current.spec, id = addLayer(now, level).text.at(-1)!.id;
    if (now.text.length >= MAX_LAYERS) return;
    commit((s) => addLayer(s, level));
    setNewLayer(id);
    setControl((c) => ({ ...c, text: id }));
    nextFocus.current = [`.panel:not(:has([data-add])) [data-level-of="${id}"]`];
  };
  const addRow = (
    <div class="slot layer" key="add" data-row="layer-add">
      <button class="lvl" data-add-level={addLevel} aria-label={`Adds ${LEVEL_SAID(addLevel)}: change level`} onClick={() => setAddLevel(LEVELS[(LEVELS.indexOf(addLevel) + 1) % LEVELS.length])}><L t={LEVEL_SHORT[addLevel]} /></button>
      <button class="icon wide" data-add={addLevel} aria-disabled={spec.text.length >= MAX_LAYERS} aria-label={spec.text.length >= MAX_LAYERS ? 'Eight layers' : `Add ${LEVEL_SAID(addLevel)}`} onClick={() => onAdd()}><Icon n="add" /><L t={spec.text.length >= MAX_LAYERS ? 'Eight layers' : 'Add layer'} /></button>
    </div>
  );
  /** In a row of names: the first level that no layer has. */
  const addName = <button class="add" data-add aria-disabled={spec.text.length >= MAX_LAYERS} onClick={() => onAdd(LEVELS.find((v) => !spec.text.some((l) => l.level === v)) ?? 'body')}><Icon n="add" /><L t={spec.text.length >= MAX_LAYERS ? 'Eight layers' : 'Add'} /></button>;
  /** Rows two to a page, or all on one page where four 48 px rows fit (spec 10.1: page chips only when they do not fit).
   *  A short last page keeps a full page's row height and leaves room at its foot, so no control is stretched to twice
   *  the height of the rest (review bundle 7 M4: the Advanced Type tab's page 2 at 412 x 915). */
  const paged = (rows: PanelRow[]) => (way === 'pages' ? inPages(rows.map((r) => (isNamed(r) ? r.row : r))) : [byName(rows)]);
  /** One row as it is, whatever it is. */
  const whole = (r: Named['row']): ComponentChildren => (isSpan2(r) ? r.node : isTogether(r) ? r.of(0, r.together) : r);
  /**
   * The controls of a tab by their names (src/look.ts, `panel`). `head`: the choice that the tab is for, always in sight; then the rest stands
   * beside it, in one row. `extra`: a key at the end of the names.
   */
  const byName = (rows: PanelRow[], head?: ComponentChildren, extra?: ComponentChildren) => {
    const all = new Map<string, { id: string; name: string; rows: ComponentChildren[] }>();
    for (const r of rows) {
      if (!r) continue;
      const n = isNamed(r) ? r : named('rest', 'More', r as ComponentChildren), g = all.get(n.id) ?? { id: n.id, name: n.name, rows: [] };
      g.rows.push(whole(n.row)); all.set(n.id, g);
    }
    const list = [...all.values()], at = list.find((g) => g.id === control[tab]) ?? list[0];
    if (way === 'open') return (
      <div class="controls">
        {head && <div class="head">{head}</div>}
        {list.map((g) => <section class="control" key={g.id} data-control={g.id} aria-label={g.name}><L t={g.name} c="named" />{g.rows}</section>)}
        {extra}
      </div>
    );
    if (head) return <div class="controls">{list.length > 0 && <div class="line"><Lane>{list.map((g) => <div class="control" key={g.id} data-control={g.id}>{g.rows}</div>)}</Lane></div>}<div class="head"><Lane>{head}</Lane></div></div>;
    const one = oneOf('Controls', list.map((g) => g.id), at?.id, (id) => setControl((c) => ({ ...c, [tab]: id })));
    return (
      <div class="controls">
        {at && <div class="line"><Lane key={at.id}><div class="control" data-control={at.id}>{at.rows}</div></Lane></div>}
        <div class="head"><Lane>
          <div class="seg names"><div class="slots" {...one.row}>{list.map((g, i) => <button key={g.id} class={g === at ? 'on' : ''} {...one.item(i)} data-name={g.id}><L t={g.name} /></button>)}</div>{extra}</div>
        </Lane></div>
      </div>
    );
  };
  const inPages = (rows: (ComponentChildren | Span2 | Together)[]) => {
    // a row marked `span2` takes two rows' height and counts as two (review bundle 13 M5: the Focus pad)
    const per = perPage, out: ComponentChildren[][] = [];
    let page: ComponentChildren[] = [], used = 0;
    const room = (n: number) => { if (used + n > per && page.length) { out.push(page); page = []; used = 0; } };
    for (const r of rows) {
      if (isTogether(r)) {
        // more rows than a page has (the three of Tiles on a short screen): they go on from where they are, and the rows
        // of each page are a choice of its own, as the style tiles are
        if (r.together <= per) room(r.together);
        for (let i = 0; i < r.together;) { room(1); const n = Math.min(per - used, r.together - i); page.push(r.of(i, i + n)); used += n; i += n; }
        continue;
      }
      const two = isSpan2(r), n = two ? 2 : 1;
      room(n);
      page.push(two ? <div class="span2" style={{ gridRow: 'span 2', display: 'flex', minHeight: 0 }}>{r.node}</div> : r);
      used += n;
    }
    if (page.length) out.push(page);
    const units = rows.reduce<number>((a, r) => a + (isSpan2(r) ? 2 : isTogether(r) ? r.together : 1), 0);
    return out.map((r) => <div class="rows" style={out.length > 1 || rows.some(isSpan2) ? { gridTemplateRows: `repeat(${out.length > 1 ? per : units}, minmax(0, ${desk ? 'var(--row)' : '1fr'}))` } : undefined}>{r}</div>);
  };
  const layerRows = (l: TextLayer, rows: ComponentChildren[]) => rows.map((r) => named(l.id, LEVEL_SAID(l.level), r));
  const textPages = way === 'pages' ? paged([...spec.text.map(textRow), addRow]) : [byName(spec.text.flatMap((l, i) => layerRows(l, [textRow(l, i)])), undefined, addName)];
  const modeRow = seg('Light or dark', MODES, spec.mode, (m) => set({ mode: m }), 'data-mode', true);
  const finishRow = seg('Finish', FINISHES, spec.finish, (f) => commit((s) => markDraws(s, { ...s, finish: f })), 'data-finish');
  const marksRow = <div class="captioned"><L t="Marks" c="cap" />{seg('Marks', MARKS, spec.marks, (m) => set({ marks: m }), 'data-marks')}</div>;
  const rerollBtn = (f: Facet) => <button aria-label={REROLL_LABEL[f]} data-reroll={f} onClick={() => commit((s) => reroll(s, f))}><Icon n="reroll" /><L t={FACET_LABEL[f]} /></button>;

  // Simple (spec 10.2, R30). Mood: six live tiles, then the energy row; on a short screen the energy row is a page of
  // its own. Each tile is the design in hand with the mood's draw written in, as a tap makes it
  const moodOne = oneOf<Mood | null | undefined>('Mood', RECIPES.map((r) => r.id), spec.pick.mood, (m) => commit((s) => withMood(s, m!)), { again: true });
  const moodTileRow = (
    <div class="tiles moods" data-row="moods" {...moodOne.row}>
      {RECIPES.map((r, i) => (
        <button class={spec.pick.mood === r.id ? 'tile on' : 'tile'} {...moodOne.item(i)} data-mood={r.id}>
          <span class="thumb"><canvas ref={(c) => { moodTiles.current[r.id] = c; }} /></span>
          <span class="words"><L t={r.name} c="name" /></span>
        </button>
      ))}
    </div>
  );
  const energyRow = (
    <div class="captioned" data-row="energy"><L t="Energy" c="cap" />
      {seg('Energy', ENERGY_LIST.map((e) => [e.id, e.name, ENERGY_ICON[e.id]] as Opt<Energy>), spec.pick.mood ? spec.pick.energy ?? 'bold' : ('' as Energy), (e) => commit((s) => withEnergy(s, e)), 'data-energy', true)}
    </div>
  );
  const moodPages = way !== 'pages' ? [byName([named('energy', 'Energy', energyRow)], moodTileRow)] : roomy ? [<div class="rows mood-page">{moodTileRow}{energyRow}</div>] : [moodTileRow, <div class="rows" style={{ gridTemplateRows: 'repeat(2, minmax(0, 1fr))' }}>{energyRow}</div>];
  // Colour: five proposed palettes as chips (a tap sets pick.palette), then Light/Dark and New palettes (a new colour
  // seed: five new offers, nothing else moves; Back steps through earlier offers)
  // a palette picked elsewhere that the offers lack is shown first and pressed (bundle 12 M2)
  const offers = chipsFor(spec), chosen = spec.pick.palette ?? offers[0]?.id;
  // a tap on the chosen one pins it, and takes away the colours of its own that Advanced gave it
  const offerOne = oneOf('Palette', offers.map((o) => o.id), chosen, (id) => commit((s) => ({ ...s, pick: { ...s.pick, palette: id, colours: null } })), { again: true });
  const offerRow = (
    <div class="offers" data-row="offers" {...offerOne.row}>
      {offers.map((o, i) => (
        <button key={o.id} class={chosen === o.id ? 'offer on' : 'offer'} {...offerOne.item(i)} data-offer={o.id} aria-label={plainName(o.id, spec.style)}>
          <span class="bands">{o.colours.map((c) => <i style={{ background: c }} />)}</span>
          <L t={plainName(o.id, spec.style)} c="name" />
        </button>
      ))}
    </div>
  );
  const newPalettes = <button class="newpal" data-reroll="colour" data-testid="new-palettes" aria-label="New palettes" onClick={() => commit((s) => reroll(s, 'colour'))}><Icon n="newPalettes" /><L t="New palettes" /></button>;
  const paletteActions = <div class="slot" data-row="colour-actions">{modeRow}{newPalettes}</div>;
  const colourPagesSimple = way !== 'pages' ? [byName([named('mode', 'Light or dark', paletteActions)], offerRow)] : roomy ? [<div class="rows colour-page">{offerRow}{paletteActions}</div>] : [offerRow, <div class="rows" style={{ gridTemplateRows: 'repeat(2, minmax(0, 1fr))' }}>{paletteActions}</div>];
  // Look: Finish, Marks and three rerolls (New colours is New palettes on the Colour tab)
  const lookPages = paged([
    // spec 7 (R7): every finish and marks level draws
    named('finish', 'Finish', finishRow),
    named('marks', 'Marks', marksRow),
    named('new', 'New', <div class="captioned"><L t="New" c="cap" /><div class="seg rerolls" role="group" aria-label="New">{(['layout', 'graphic', 'type'] as Facet[]).map(rerollBtn)}</div></div>),
  ]);

  // Advanced (spec 10.3): the controls the parts list for the design on screen, drawn by kind
  // a control whose effect hangs on how the text fits is tried with the fonts in use (review R10 S1): a few solves, so
  // only when the design or the stage changes
  // the shelf filter holds only shelves the list has (with Any style off, House alone); a shelf the list lacks reads as all
  const palList = pickerList(spec.style, anyStyle), shelves = shelvesIn(palList), shelfOn = shelf && shelves.includes(shelf) ? shelf : null;
  const adv: Advanced | null = useMemo(() => (advanced && scene ? advancedOf(spec, scene, (s) => sceneOf(s, undefined, { pairing: scene.pairing }), { any: anyStyle, shelf: shelfOn }) : null), [advanced, spec, scene, anyStyle, shelfOn, ownAt]);
  const setCtl = (c: Control, v: Value, merge = false) => commit((s) => apply(s, c, v), merge ? 'ctl:' + c.id : null);
  /** A control of Advanced with its name. */
  const ctl = (c: Control): Named => named(c.id, c.label, ctlRow(c));
  const ctlRow = (c: Control): ComponentChildren => {
    const cur = read(spec, c.where);
    if (c.kind === 'choice' && c.options.length <= Math.max(SEG_MAX, LOOK.rowMax)) {
      // a long one is a stepper in rstr, which shows what Auto draws: the row marks it, as the treatments do
      const long = c.options.length > SEG_MAX;
      const one = oneOf(c.label, c.options.map((o) => o.v), cur, (v) => setCtl(c, v));
      return (
        <div class="captioned" data-row={c.id}><L t={c.label} c="cap" />
          {c.outside !== undefined && cur !== null && !c.options.some((o) => o.v === cur) && <L t={c.outside} c="value" />}
          <div class="seg" {...one.row}>
            {c.options.map((o, i) => <button class={cur === o.v ? 'on' : long && cur === null && c.drawn === o.v ? 'drawn' : ''} {...one.item(i)} data-ctl={c.id} data-v={String(o.v)}><Icon n={optionIcon(c.id, o.v, o.label)} /><L t={o.label} /></button>)}
          </div>
        </div>
      );
    }
    if (c.kind === 'choice') {
      // a stepper through Auto and every option: one thumb, nothing to scroll; unset, it shows what the design draws
      // (muted) and steps from there (review R10 M6)
      const at = cur === null && c.drawn !== undefined ? c.drawn : cur;
      const found = c.options.findIndex((o) => o.v === at), i = Math.max(0, found);
      // a value set that the options do not hold (a palette on another shelf, R29) is named; the steps start the list
      const off = found < 0 && cur !== null && c.outside !== undefined;
      return (
        <div class="captioned stepper" data-row={c.id}><L t={c.label} c="cap" />
          <button class="step" aria-label={`${c.label}: previous`} data-ctl-prev={c.id} onClick={() => setCtl(c, stepChoice(c, cur, -1))}><Icon n="prev" /></button>
          <L t={off ? c.outside! : c.options[i].label} c={cur === null ? 'value unset' : 'value'} />
          <button class="step" aria-label={`${c.label}: next`} data-ctl-next={c.id} onClick={() => setCtl(c, stepChoice(c, cur, 1))}><Icon n="next" /></button>
        </div>
      );
    }
    if (c.kind === 'range') {
      const v = typeof cur === 'number' ? cur : c.shown ?? c.min;
      // a scale-like range moves in log space: equal thumb travel, equal ratio (review R10 M2)
      const lg = !!c.log && c.min > 0, span = Math.log(c.max / c.min);
      const toT = (x: number) => Math.round((LOG_STEPS * Math.log(Math.max(c.min, Math.min(c.max, x)) / c.min)) / span);
      // the words of the value, for the eye and for a screen reader: the slider itself has the place on the log range
      const said = c.names?.[Math.round(v - c.min)] ?? num(v, c.step);
      const fromT = (t: number) => Number((c.min * Math.exp((span * t) / LOG_STEPS)).toPrecision(4));
      return (
        <div class="captioned ranged" data-row={c.id} style={{ '--at': lg ? toT(v) / LOG_STEPS : (v - c.min) / (c.max - c.min) }}><L t={c.label} c="cap" />
          <input type="range" class="range" aria-valuetext={cur === null ? `${said}, auto` : said} min={lg ? 0 : c.min} max={lg ? LOG_STEPS : c.max} step={lg ? 1 : c.step} value={lg ? toT(v) : v} aria-label={c.label} data-ctl={c.id}
            onInput={(e) => { const x = Number((e.target as HTMLInputElement).value); setCtl(c, lg ? fromT(x) : x, true); }} />
          <L t={said} c={cur === null ? 'value unset' : 'value'} />
          <button class={cur === null ? 'auto on' : 'auto'} aria-pressed={cur === null} aria-label={`${c.label}: auto`} data-ctl-auto={c.id} onClick={() => setCtl(c, null)}><L t="Auto" /></button>
        </div>
      );
    }
    const on = cur === null;
    return (
      <div class="slot edge" data-row={c.id}><L t={c.label} c="cap" /><L t={on ? c.onLabel : c.offLabel} c="hint" />
        <button class={on ? 'switch on' : 'switch'} role="switch" aria-checked={on} aria-label={c.label} data-ctl={c.id} data-testid={c.id === 'pomo.paperEdge' ? 'paper-edge' : undefined}
          onClick={() => setCtl(c, on ? c.off : null)}><i /></button>
      </div>
    );
  };
  /** Switches of one kind (the marks allowed) as rows of toggles: pressed is on. Every row carries the caption, so
   * every page the rows fall on starts with it (review R24 M2: pages 2 to 5 of Elements had none). */
  const switchRows = (list: Control[], cap: string) => chunk(list, PER_ROW).map((part, k) => named('switches', cap, (
    <div class="captioned" data-row={'switches-' + k}><L t={cap} c="cap" />
      <div class="seg" role="group" aria-label={cap}>
        {part.map((c) => {
          const on = read(spec, c.where) === null;
          // an element's switch carries its family's icon; a mark's the marks icon (spec 10.1, R30)
          const fam = c.where.at === 'element' ? FAMILIES.find((f) => f.members.includes((c.where as { key: string }).key))?.id ?? 'more' : null;
          return <button class={on ? 'on' : ''} aria-pressed={on} data-ctl={c.id} onClick={() => c.kind === 'switch' && setCtl(c, on ? c.off : null)}><Icon n={fam ? FAMILY_ICON[fam] : 'marksFull'} /><L t={c.label} /></button>;
        })}
      </div>
    </div>
  )));
  const newRow = (f: Facet) => named('new', 'New', <div class="captioned"><L t="New" c="cap" /><div class="seg rerolls">{rerollBtn(f)}</div></div>);
  const tabRows = (t: 'layout' | 'graphic' | 'type' | 'photo') => (adv ? adv.tabs[t] : []);

  // Graphic tab: the choices, then the parameters of one drawn graphic at a time (a stepper picks which)
  const gAll = tabRows('graphic'), gLib = gAll.filter((c) => c.kind === 'range' && c.where.at === 'params' && c.where.key.startsWith('g.'));
  const gNames = [...new Set(gLib.map((c) => (c.where as { key: string }).key.split('.')[1]))];
  const gOne = gNames[tune % Math.max(1, gNames.length)];
  const tuneRow = gNames.length ? [
    named('tune', 'Tune', <div class="captioned stepper" data-row="tune"><L t="Tune" c="cap" />
      <button class="step" aria-label="Tune: previous graphic" data-tune-prev onClick={() => setTune((x) => (x + gNames.length - 1) % gNames.length)}><Icon n="prev" /></button>
      <L t={human(gOne)} c="value" />
      <button class="step" aria-label="Tune: next graphic" data-tune-next onClick={() => setTune((x) => (x + 1) % gNames.length)}><Icon n="next" /></button>
    </div>),
  ] : [];

  // Colour tab: the palette, the design's colours (each a system colour picker), reset, the warning (spec 5)
  const colours = adv?.colours ?? [];
  const warn = scene?.colourWarn?.length ? scene.colourWarn : null;
  const swatch = (d: DesignColour, i: number) => (
    <label class={d.now !== d.base ? 'swatch on' : 'swatch'} style={{ background: d.now }} data-swatch={i}>
      <input type="color" value={d.now} aria-label={d.label} data-colour={i} onInput={(e) => commit((s) => setColour(s, d.roles, (e.target as HTMLInputElement).value), 'colour:' + d.roles.join())} />
      <L t={d.label} c="name" />
    </label>
  );
  const edited = !!spec.pick.colours?.[spec.mode];
  // the palette picker's switch and filter (spec 10.3, R29): Any style off lists the style's own palettes, on the whole
  // library; the shelf steps through All and each shelf the list holds
  const anyRow = (
    <div class="slot edge" data-row="any-style"><L t="Any style" c="cap" /><L t={anyStyle ? 'Whole library' : 'This style only'} c="hint" />
      <button class={anyStyle ? 'switch on' : 'switch'} role="switch" aria-checked={anyStyle} aria-label="Any style" data-testid="any-style" onClick={() => setAnyStyle((x) => !x)}><i /></button>
    </div>
  );
  const shelfOpts: (Shelf | null)[] = [null, ...shelves], si = Math.max(0, shelfOpts.indexOf(shelfOn)), sn = shelfOpts.length;
  const shelfOne = oneOf('Shelf', shelfOpts, shelfOn, setShelf);
  const shelfRow = sn <= LOOK.rowMax && LOOK.rowMax > SEG_MAX ? (
    <div class="captioned" data-row="shelf"><L t="Shelf" c="cap" />
      <div class="seg" {...shelfOne.row}>{shelfOpts.map((v, i) => <button class={v === shelfOn ? 'on' : ''} {...shelfOne.item(i)} data-shelf={v ?? 'all'}><L t={v ? SHELF_LABEL[v] : 'All'} /></button>)}</div>
    </div>
  ) : (
    <div class="captioned stepper" data-row="shelf"><L t="Shelf" c="cap" />
      <button class="step" aria-label="Shelf: previous" data-shelf-prev onClick={() => setShelf(shelfOpts[(si + sn - 1) % sn])}><Icon n="prev" /></button>
      <L t={shelfOn ? SHELF_LABEL[shelfOn] : 'All'} c={shelfOn ? 'value' : 'value unset'} />
      <button class="step" aria-label="Shelf: next" data-shelf-next onClick={() => setShelf(shelfOpts[(si + 1) % sn])}><Icon n="next" /></button>
    </div>
  );
  /** Reset: this mode's colours back to the palette's; the other form's edits stay. */
  const resetColours = (s: Spec): Spec => {
    const all = { ...(s.pick.colours ?? {}) };
    delete all[s.mode];
    return { ...s, pick: { ...s.pick, colours: Object.keys(all).length ? all : null } };
  };

  // Photo tab (spec 10.2, 10.3, 8.9): add or change, remove, New crop, the Treatment tiles (R15); Advanced adds role,
  // scale, offset and the treatment's parameters. Tiles in Advanced (R39): one slot per photo module, up to four
  const onFile = async (e: Event) => {
    const input = e.target as HTMLInputElement, f = input.files?.[0];
    input.value = '';
    if (!f) return;
    setPhotoState('reading');
    try {
      const id = await addPhoto(f);
      setPhotoState('');
      const k = fileSlot.current;
      fileSlot.current = 0;
      commit((s) => (k < 0 ? addPhotoSlot(s, id, drawnScene.current?.modules ?? null) : k === 0 ? withPhoto(s, id) : setPhotoAt(s, k, id)));
    } catch { setPhotoState('failed'); }
  };
  const photos = photosOf(spec);
  // the form drawn (which treatments it can take)
  const form = choosePalette(spec);
  const photoItemOf = (id: string | undefined) => (id ? scene?.items.find((i) => i.kind === 'graphic' && i.name === 'photo' && i.params.id === id) as GraphicItem | undefined : undefined);
  const tilesPhotos = advanced && spec.style === 'tiles';
  const mods = scene?.modules;
  const nSlots = tilesPhotos ? Math.min(PHOTO_MAX, mods?.photo ?? photos.length) : 0;
  const cur = Math.max(0, Math.min(slot, nSlots - 1));
  const roomFor = !!mods && (photos.length < nSlots || (nSlots < MODULE_MAX.photo && mods.text + nSlots + 1 <= 9));
  const canAdd = tilesPhotos && photos.length < PHOTO_MAX && photos.length <= nSlots && roomFor;
  /** The rows of photo k: add or change, remove, its hint, its Treatment tiles (spec 10.2, 8.9). */
  const photoRowsOf = (k: number, tiles: boolean): PanelRow[] => {
    // in Tiles a photo past the slots (the Photo stepper set under the photos held) is kept, not shown: its slot is new
    const e = tiles && k >= nSlots ? undefined : photos[k], has = !!e, shown = photoOf(e?.id), gone = !!e && goneIds.includes(e.id);
    const hint = photoState === 'reading' ? 'Reading photo' : photoState === 'failed' ? 'Could not read that photo'
      : !has ? 'Kept on this phone only' : gone ? 'Photo not on this phone' : shown ? `${shown.w} × ${shown.h} px${!tiles && photos.length > 1 ? ` · 1 of ${photos.length}` : ''}` : '';
    // where one photo is shown and the design holds more (Simple, or a style that is not Tiles), the hint says how many:
    // Remove then brings the next into view (spec 8.12; review R39 M2, Pedro's call at H13)
    // the treatment the design draws (review R15 S1, M7)
    const drawnTreat = photoItemOf(e?.id)?.params?.treat;
    const treatNow = e?.treatment ?? null;
    const setTreat = (v: string | null) => commit((s) => (k === 0 ? apply(s, treatmentControl(undefined, undefined, s.style), v) : setPhotoOf(s, k, { treatment: v })));
    // Treatment tiles (spec 10.2): Auto (the graphic stream's) and the treatments, four to a row (SEG_MAX), so the eight
    // fill two rows and no page holds a short row alone (review bundle 5 M7), each row at one label size (review R15
    // S5); a treatment the palette cannot draw is disabled (S1); while Auto is on, the tile of the treatment drawn is
    // marked (M7). Tile is offered on a Tiles design in Simple too from R39 (spec 8.12; review R38 M10): the nine
    // tiles then go three to a row (PER_ROW), so Tile is not alone on a row (review R39 M3)
    const treats = [null, ...treatmentsFor(spec.style)] as (Treatment | null)[];
    const treatRows = chunk(treats, treats.length > SEG_MAX && treats.length % SEG_MAX !== 0 && treats.length % PER_ROW === 0 ? PER_ROW : SEG_MAX);
    const treatChoice: Together = { together: treatRows.length, of: (from, to) => {
      const part = treatRows.slice(from, to), list = part.flat(), one = oneOf('Treatment', list, treatNow as Treatment | null, setTreat, { off: (v) => !has || (v !== null && !treatOffered(v, form)) });
      return (
        <div class="treats" {...one.row}>
          {part.map((row, j) => (
            <div class="seg" data-row={'photo-treat-' + (from + j)} data-fit-row="treat">
              {row.map((v) => {
                const on = treatNow === v, drawnHere = !on && v !== null && treatNow == null && drawnTreat === v;
                return <button class={on ? 'on' : drawnHere ? 'drawn' : ''} {...one.item(list.indexOf(v))} data-drawn={drawnHere ? '' : undefined} data-treat={v ?? 'auto'}><Icon n={TREAT_ICON[v ?? 'auto'] ?? 'tune'} /><L t={v ? TREATMENT_LABEL[v] : 'Auto'} /></button>;
              })}
            </div>
          ))}
        </div>
      );
    } };
    return [
      named('photo-file', 'Photo', <div class="seg" role="group" aria-label="Photo" data-row="photo-file">
        <button data-testid="photo-add" disabled={photoState === 'reading' || (tiles && !has && k >= nSlots && !canAdd)} onClick={() => { fileSlot.current = tiles && k >= nSlots ? -1 : Math.min(k, photos.length); fileIn.current?.click(); }}><Icon n="photo" /><L t={has ? 'Change' : 'Add photo'} /></button>
        <button data-testid="photo-remove" disabled={tiles ? !(has || (spec.pick.modules?.photo ?? 0) > k) : !has} onClick={() => { nextFocus.current = ['[data-testid=photo-remove]', '[data-testid=photo-add]']; commit((s) => (tiles ? removePhotoSlot(s, k) : withPhoto(s, null))); }}><Icon n="close" /><L t="Remove" /></button>
        {/* Advanced only (spec 10.3, R31): the Logo page of the Photo tab */}
        {advanced && <button data-testid="to-logo" aria-label="Logo page" onClick={() => goTo(photoAdvN.current, 'logo-file')}><Icon n="logo" /><L t="Logo" /></button>}
      </div>),
      // Tiles crops each photo about its focus at the layout stream's scale (spec 8.12): no New crop there
      named('photo-file', 'Photo', <div class="captioned" data-row="photo-crop">
        <L t={hint} c={photoState === 'failed' || gone ? 'hint warn' : 'hint'} />
        {!tiles && <div class="seg rerolls one"><button data-testid="photo-crop" disabled={!has} aria-label="New crop" onClick={() => commit((s) => newCrop(s))}><Icon n="reroll" /><L t="New crop" /></button></div>}
      </div>),
      named('photo-treat', 'Treatment', treatChoice),
    ];
  };
  const photoRows = photoRowsOf(0, false);
  const photoPages = paged(photoRows);
  // Tiles (spec 8.12, 10.3): Focus, the point of photo k that must stay in view: a tap on the photo sets it
  const focusRowOf = (k: number) => {
    const e = photos[k];
    if (spec.style !== 'tiles' || !e || !photoOf(e.id)) return null;
    const at = e.focus ?? { x: 0.5, y: 0.5 }, toFocus = (focus: { x: number; y: number }, key: string) => commit((s) => setPhotoOf(s, k, { focus }), key);
    return span2(
      <div class="captioned" data-row="photo-focus" style={{ flex: 1 }}><L t="Focus" c="cap" />
        {/* the library's touch pad: a finger, a drag (one step of Back) and the arrow keys; the photo does not fill it, so a place is worked out here */}
        <div class="focuspad" role="group" data-part="touch-pad" data-controlled data-testid="photo-focus" aria-label="Focus: the point of the photo that must stay in view"
          {...onPart((d) => {
            if (d.phase === 'up') return;
            if (d.phase === 'down') strokes.current++;
            const b = document.querySelector('[data-testid=photo-focus]')!.getBoundingClientRect(), p = d.at as { x: number; y: number }, hand = d.by === 'hand';
            const f = hand ? focusAt(e.id, p.x * b.width, (1 - p.y) * b.height, b.width, b.height) : { x: d.x!, y: Math.round((1 - d.y!) * 1000) / 1000 };
            if (f) toFocus(f, hand ? `focus:${k}:${strokes.current}` : `focus-keys:${k}`);
          })}>
          <div data-el="surface">
            <canvas ref={(c) => { if (c) { const b = c.getBoundingClientRect(); photoThumb(c, e.id, e.focus, Math.max(1, b.width) * devicePixelRatio, Math.max(1, b.height) * devicePixelRatio); } }} />
            {(['x', 'y'] as const).map((a) => (
              <input key={a} type="range" data-el={a} min={0} max={1} step={0.01} value={a === 'x' ? at.x : 1 - at.y} tabIndex={a === 'x' ? 0 : -1} aria-label={a === 'x' ? 'Across' : 'Up and down'} aria-orientation={a === 'y' ? 'vertical' : undefined}
                aria-valuetext={`${Math.round(at[a] * 100)}% from the ${a === 'x' ? 'left' : 'top'}`}
                onInput={(ev) => { const v = Number((ev.target as HTMLInputElement).value); toFocus(a === 'x' ? { ...at, x: v } : { ...at, y: Math.round((1 - v) * 1000) / 1000 }, `focus-keys:${k}`); }} />
            ))}
          </div>
        </div>
      </div>
    );
  };
  // Tiles in Advanced (spec 10.3, R39): one slot per photo module, as the Photo stepper of Modules counts them (a module
  // with no photo to draw too, review R38 M2), and an add button while a fifth photo module could not be asked for and
  // a module can be added (nine at most, 8.12); then the slot's rows, its Focus and its treatment's parameters
  const slotList = Array.from({ length: nSlots }, (_, i) => i), slotOne = oneOf('Photos', slotList, cur, setSlot);
  const slotsRow = tilesPhotos ? (
    <div class="seg" data-row="photo-slots" data-slots={nSlots}>
      {/* one of many, and Add beside it: a button that is not a choice */}
      {nSlots > 0 && <div class="slots" {...slotOne.row}>
        {slotList.map((i) => <button class={i === cur ? 'on' : ''} {...slotOne.item(i)} data-slot={i} aria-label={`Photo ${i + 1}${photos[i] ? '' : ', empty'}`}><Icon n={photos[i] ? 'photo' : 'add'} /><L t={String(i + 1)} /></button>)}
      </div>}
      {nSlots < PHOTO_MAX && <button data-testid="photo-slot-add" aria-label="Add a photo" disabled={!canAdd || photoState === 'reading'} onClick={() => { fileSlot.current = photos.length < nSlots ? photos.length : -1; if (photos.length < nSlots) setSlot(photos.length); else setSlot(nSlots); fileIn.current?.click(); }}><Icon n="add" /><L t="Add" /></button>}
    </div>
  ) : null;
  const slotItem = tilesPhotos ? photoItemOf(photos[cur]?.id) : undefined;
  // a treatment's parameters are the design's, shared by every photo in that treatment (spec 8.12, R39): with more than
  // one photo the caption says so (review R39 M8, Pedro's call at H13)
  const slotTreat = slotItem?.params?.treat as keyof typeof TREATMENT_LABEL | undefined;
  const sharedLabel = (c: Control): Control => (photos.length > 1 && slotTreat && TREATMENT_LABEL[slotTreat] ? { ...c, label: `${c.label} · every ${TREATMENT_LABEL[slotTreat].toLowerCase()}` } : c);
  const focusOf = (k: number): Named[] => { const r = focusRowOf(k); return r ? [named('photo-focus', 'Focus', r)] : []; };
  const photoAdvRows: PanelRow[] = tilesPhotos
    ? [named('photo-slots', 'Photos', slotsRow), ...photoRowsOf(cur, true), ...(cur < nSlots ? focusOf(cur) : []), ...(slotItem ? treatControls(slotItem, form).filter((c) => c.id !== 'photo.duo') : []).map((c) => ctl(sharedLabel(c)))]
    : [...photoRows, ...focusOf(0), ...(adv?.tabs.photo ?? []).filter((c) => c.id !== 'photo.treatment').map(ctl)];
  const photoAdv = way === 'pages' ? paged(photoAdvRows) : [];
  photoAdvN.current = photoAdv.length;

  // Logo page (spec 8.10, 10.3, R31), Advanced's Photo tab only: add or replace, remove, Colour (Original, One colour, By
  // colour), the colour tiles, Place (Auto, Corner, Footer), Size (S, M, L). Simple has no logo control.
  const onLogoFile = async (e: Event) => {
    const input = e.target as HTMLInputElement, f = input.files?.[0];
    input.value = '';
    if (!f) return;
    setLogoState('reading');
    try {
      const id = await addLogo(f);
      setLogoState('');
      setLogoFrom(0);
      commit((s) => withLogo(s, id));
    } catch (err) { setLogoState(err instanceof LogoRefused ? err.why : 'failed'); }
  };
  const logo = spec.logo ?? null, ld = logoOf(logo?.id);
  const logoMode = !logo?.colour || logo.colour === 'original' ? 'original' : 'one' in logo.colour ? 'one' : ld?.map ? 'map' : 'original';
  const logoDrawn = scene?.items.find((i) => i.kind === 'graphic' && i.name === 'logo') as GraphicItem | undefined;
  const formNow = editedForm(form, spec);
  const tHex = (t: LogoTarget) => (t === WHITE_ID ? LOGO_WHITE : t === BLACK_ID ? LOGO_BLACK : formNow[t] ?? formNow.accent ?? formNow.ink);
  // review R31 S4: a file refused for its size or its depth says so; S3: an SVG's text (and masks, filters, markers,
  // patterns) the engine does not draw is named
  const undrawn = ld?.undrawn ?? [];
  const logoHint = logoState === 'reading' ? 'Reading logo' : logoState === 'failed' ? 'Not a PNG or SVG it can read'
    : logoState === 'large' ? 'Too large for a logo' : logoState === 'deep' ? 'Nested too deep for a logo'
    : !logo ? 'PNG or SVG, kept on this phone' : logoGone ? 'Logo not on this phone'
    : undrawn.includes('text') ? 'Text in this SVG is not drawn: outline it first' : undrawn.length ? `Not drawn: ${undrawn.join(', ')}`
    : scene?.logo?.note ? scene.logo.note
    : ld ? (ld.kind === 'svg' ? 'SVG, drawn as vector' : `PNG ${ld.w} × ${ld.h} px`) : '';
  const froms = ld?.colours ?? [], from = froms[logoFrom % Math.max(1, froms.length)];
  const mapOf = (): Record<string, LogoTarget> => (logo?.colour && logo.colour !== 'original' && 'map' in logo.colour ? logo.colour.map : ld ? firstMap(ld) : {});
  const targetNow: LogoTarget | null = logoMode === 'one' ? (logo!.colour as { one: LogoTarget }).one : logoMode === 'map' && from ? mapOf()[from] ?? null : null;
  const setTarget = (t: LogoTarget) => commit((s) => setLogo(s, { colour: logoMode === 'map' && from ? { map: { ...mapOf(), [from]: t } } : { one: t } }));
  const colourOne = oneOf('Logo colours', ['original', 'one', 'map'], logoMode, (v) => commit((s) => setLogo(s, { colour: v === 'original' ? null : v === 'one' ? { one: targetNow ?? 'ink' } : { map: mapOf() } })), { off: (v) => !logo || !ld || (v === 'map' && !ld.map) });
  const targetOne = oneOf<LogoTarget | null>('Logo drawn as', ['ink', 'accent', WHITE_ID, BLACK_ID], targetNow, (t) => setTarget(t!), { off: () => !logo || !ld || logoMode === 'original' });
  const placeOne = oneOf<LogoPlace | null>('Logo place', [null, 'corner', 'footer'], logo?.place ?? null, (v) => commit((s) => setLogo(s, { place: v })), { off: () => !logo });
  const sizeOne = oneOf<LogoSize | undefined>('Logo size', ['s', 'm', 'l'], logo?.size, (v) => commit((s) => setLogo(s, { size: v })), { off: () => !logo });
  const logoRows = [
    named('logo-file', 'Logo', <div class="seg" role="group" aria-label="Logo" data-row="logo-file">
      <button class={logo ? 'logothumb' : ''} data-testid="logo-add" disabled={logoState === 'reading'} aria-label={logo ? 'Replace logo' : 'Add logo'} onClick={() => logoIn.current?.click()}>
        {logo && ld ? <><canvas ref={(c) => { if (c && logo) logoThumb(c, logo.id, 96 * devicePixelRatio, 48 * devicePixelRatio, logoDrawn); }} /><Icon n="replace" /></> : <><Icon n="logo" /><L t="Add logo" /></>}
      </button>
      {logo && <button data-testid="logo-replace" onClick={() => logoIn.current?.click()}><Icon n="replace" /><L t="Replace" /></button>}
      <button data-testid="logo-remove" disabled={!logo} onClick={() => commit((s) => withLogo(s, null))}><Icon n="remove" /><L t="Remove" /></button>
      <button data-testid="to-photo" aria-label="Photo page" onClick={() => goTo(0, 'photo-file')}><Icon n="photo" /><L t="Photo" /></button>
    </div>),
    named('logo-colour', 'Logo colour', <div class="captioned" data-row="logo-colour"><L t="Colour" c="cap" />
      <div class="seg" {...colourOne.row}>
        {([['original', 'Original', 'logoOriginal'], ['one', 'One colour', 'logoOne'], ['map', 'By colour', 'logoMap']] as [string, string, IconName][]).map(([v, label, ic], i) => (
          <button class={logoMode === v ? 'on' : ''} {...colourOne.item(i)} data-logo-colour={v}><Icon n={ic} /><L t={label} /></button>
        ))}
      </div>
    </div>),
    named('logo-as', 'Logo as', <div class="captioned" data-row="logo-as">
      {logoMode === 'map' && from
        ? <button class="logofrom" data-testid="logo-from" aria-label={`Logo colour ${logoFrom % froms.length + 1} of ${froms.length}: next`} onClick={() => setLogoFrom((x) => (x + 1) % froms.length)}><Dot c={from} /><L t={`${logoFrom % froms.length + 1}/${froms.length}`} c="cap" /></button>
        : <L t="As" c="cap" />}
      <div class="seg" {...targetOne.row}>
        {(['ink', 'accent', WHITE_ID, BLACK_ID] as LogoTarget[]).map((t, i) => (
          <button class={targetNow === t ? 'on' : ''} {...targetOne.item(i)} data-logo-target={t}><Dot c={tHex(t)} /><L t={TARGET_LABEL[t]} /></button>
        ))}
      </div>
    </div>),
    named('logo-place', 'Logo place', <div class="captioned" data-row="logo-place"><L t="Place" c="cap" />
      <div class="seg" {...placeOne.row}>
        {([[null, 'Auto', 'auto'], ['corner', 'Corner', 'corner'], ['footer', 'Footer', 'footer']] as [LogoPlace | null, string, IconName][]).map(([v, label, ic], i) => (
          <button class={(logo?.place ?? null) === v ? 'on' : ''} {...placeOne.item(i)} data-logo-place={v ?? 'auto'}><Icon n={ic} /><L t={label} /></button>
        ))}
      </div>
    </div>),
    named('logo-size', 'Logo size', <div class="captioned" data-row="logo-size">
      <L t={logoHint} c={logoState === 'failed' || logoState === 'large' || logoState === 'deep' || logoGone || scene?.logo?.note || undrawn.length ? 'hint warn' : 'hint'} />
      <div class="seg sizes" {...sizeOne.row}>
        {([['s', 'S', 'sizeS'], ['m', 'M', 'sizeM'], ['l', 'L', 'sizeL']] as [LogoSize, string, IconName][]).map(([v, label, ic], i) => (
          <button class={logo?.size === v ? 'on' : ''} {...sizeOne.item(i)} aria-label={`Size ${label}`} data-logo-size={v}><Icon n={ic} /><L t={label} /></button>
        ))}
      </div>
    </div>),
  ];

  // A person's own fonts (spec 6.1), at the end of Advanced's Type tab: one row to add files, one for each family. A tap on a
  // family sets the design in it, a second tap gives the choice back to the seed; the bin asks first, as a text layer does
  const onFontFiles = async (e: Event) => {
    const input = e.target as HTMLInputElement, files = [...(input.files ?? [])];
    input.value = '';
    if (!files.length) return;
    const design = docRef.current.spec;
    setFontShow(true);
    setFontSaid({ t: 'Reading font', warn: false });
    const r = await addFonts(files), no = r.refused, again = r.added.find((a) => a.replaced);
    const why = { notfont: `Not a font ${NAME} can read`, damaged: 'Damaged font file', large: 'Too large for a font', offline: 'Go online to add a WOFF2' };
    setFontSaid(no.length > 1 ? { t: `Not added: ${no.map((x) => x.file).join(', ')}`, warn: true } : no.length ? { t: files.length > 1 ? `${why[no[0].why]}: ${no[0].file}` : why[no[0].why], warn: true }
      : !r.kept ? { t: `No room: gone when you close ${NAME}`, warn: true } : again ? { t: `${again.family} ${again.weight} replaced`, warn: false } : null);
    // the family just added is drawn at once, so the person sees it; not on another design that was opened meanwhile
    if (r.added.length && docRef.current.spec === design) commit((s) => withOwnFont(s, r.added[0].family));
  };
  const askFont = (name: string | null, focus: string) => { setFontEdit(name); nextFocus.current = [focus]; };
  const dropFont = async (name: string) => {
    askFont(null, '[data-testid=font-add]');
    setFontShow(true);
    setFontGoes((l) => [...l, name]);
    const gone = await removeFont(name);
    setFontGoes((l) => l.filter((x) => x !== name));
    setFontSaid(gone ? null : { t: `The phone did not remove ${name}`, warn: true });
  };
  const weightsOf = (F: OwnFamily) => (F.files.length > 5 ? `${F.files.length} fonts, ${F.faces[0].weight} to ${F.faces[F.faces.length - 1].weight}` : F.files.map((f) => `${hasAxis(f) ? f.axis!.join(' to ') : f.weight}${f.italic ? ' italic' : ''}${f.variable ? ' of a variable font' : ''}`).join(', ')) + (F.files.some((f) => f.visit) ? `, until you close ${NAME}` : '');
  const fontRows = [
    named('fonts', 'Fonts', <div class="captioned" key="font-add" data-row="font-add"><L t="Fonts" c="cap" />
      <div class="said" role="status"><L t={fontSaid?.t ?? 'Yours, kept on this phone only'} c={fontSaid?.warn ? 'hint warn' : 'hint'} /></div>
      <div class="seg rerolls one"><button data-testid="font-add" onClick={() => { brotliWords().catch(() => undefined); fontIn.current?.click(); }}><Icon n="add" /><L t="Add font" /></button></div>
      {/* no list of types: a phone greys out the font files that it has no type for; the app says what is not a font */}
      <input ref={fontIn} type="file" multiple hidden data-testid="font-input" onChange={onFontFiles} />
    </div>),
    ...ownFamilies().filter((F) => !fontGoes.includes(F.name)).map((F) => {
      const on = ownFamily(ownName(spec.pick.pairing) ?? '') === F;
      return named('fonts', 'Fonts', fontEdit === F.name ? (
        <div class="slot layer editing" key={`ask ${F.name}`} data-own={F.name}>
          <button class="icon wide" data-own-remove={F.name} onClick={() => void dropFont(F.name)}><Icon n="remove" /><L t={`Remove ${F.name}`} /></button>
          <button class="icon" data-own-done aria-label="Done" onClick={() => askFont(null, `[data-own=${CSS.escape(F.name)}] [data-own-more]`)}><Icon n="check" /></button>
        </div>
      ) : (
        <div class="slot layer" key={`own ${F.name}`} data-own={F.name}>
          <div class="seg own"><button class={on ? 'on' : ''} aria-pressed={on} data-own-use={F.name} onClick={() => commit((s) => (on ? { ...s, pick: { ...s.pick, pairing: null } } : withOwnFont(s, F.name)))}><L t={F.name} /><L t={weightsOf(F)} c="weights" /></button></div>
          <button class="icon" data-own-more={F.name} aria-label={`Remove ${F.name}`} onClick={() => askFont(F.name, '[data-own-done]')}><Icon n="remove" /></button>
        </div>
      ));
    }),
  ];
  // the page of the row that speaks: a new weight or family can move the row to another page of the panel
  const fontPage = Math.floor((tabRows('type').length + 1) / perPage);

  // the text rows of Advanced: each layer, and under it its place where it has one
  const placeOf = (l: TextLayer) => {
    const k = LEVEL_SLOT[l.level], lead = leadsOf(spec.text)[k];
    return lead?.id === l.id && l.level !== 'body' && l.level !== 'label' ? adv?.positions[k] : adv?.layerPlaces[l.id];
  };
  const advText = advanced ? spec.text.flatMap((l, i) => { const pos = placeOf(l); return [textRow(l, i), ...(pos ? [<Fragment key={`place ${l.id}`}>{ctlRow(pos)}</Fragment>] : [])]; }) : [];
  const advTextNamed = advanced && way !== 'pages' ? spec.text.flatMap((l, i) => { const pos = placeOf(l); return layerRows(l, [textRow(l, i), ...(pos ? [ctlRow(pos)] : [])]); }) : [];
  // the page of the layer just added
  const newAt = spec.text.findIndex((l) => l.id === newLayer);
  const newPage = newAt < 0 ? -1 : Math.floor((newAt + (advanced ? spec.text.slice(0, newAt).filter(placeOf).length : 0)) / perPage);
  useEffect(() => { if (newPage >= 0) setPages((p) => (p.text === newPage ? p : { ...p, text: newPage })); }, [newPage]);
  useEffect(() => setNewLayer(null), [tab]);

  const styleRows: PanelRow[] = [
    named('mode', 'Light or dark', modeRow), named('finish', 'Finish', finishRow),
    ...(adv?.tabs.style.filter((c) => c.kind === 'range') ?? []).map(ctl),
    named('marks', 'Marks', marksRow),
    ...switchRows(adv?.tabs.style.filter((c) => c.kind === 'switch') ?? [], 'Allow'),
  ];
  const advPages: Record<Tab, ComponentChildren[]> = {
    style: way === 'pages' ? [...stylePages, ...paged(styleRows)] : [byName(styleRows, stylePages[0])],
    // Tiles (spec 10.3): under the Modules steppers, how many modules the design has with its text layers, of 9. The
    // steppers and the line come first (review R38 S3), so the line shares a page with the Colour stepper at both sizes;
    // New layout is on the line's row (review bundle 13 M7)
    layout: paged([...[...tabRows('layout').filter((c) => c.id.startsWith('modules.')), ...tabRows('layout').filter((c) => !c.id.startsWith('modules.'))].flatMap((c) => (c.id === 'modules.colour' && scene?.modules ? [ctl(c), named('new', 'New', 
      <div class="captioned" data-row="modules-count"><L t="Modules" c="cap" />
        <L t={`${scene.modules.text + scene.modules.graphic + scene.modules.photo + scene.modules.colour} of 9, ${scene.modules.text} of them text`} c="hint" />
        {/* review bundle 13 M7: New layout sits beside the count, so it is not a row alone on a last page */}
        <div class="seg rerolls" style={{ flex: 'none', height: '100%' }}>{rerollBtn('layout')}</div>
      </div>
    )] : [ctl(c)])), ...(tabRows('layout').some((c) => c.id === 'modules.colour') && scene?.modules ? [] : [newRow('layout')])]),
    // the Elements filter last (spec 8.0, 10.3): every graphic of the style by name, on or off
    graphic: paged([...gAll.filter((c) => !gLib.includes(c) && c.where.at !== 'element').map(ctl), newRow('graphic'), ...tuneRow, ...gLib.filter((c) => (c.where as { key: string }).key.split('.')[1] === gOne).map(ctl),
      ...switchRows(gAll.filter((c) => c.where.at === 'element'), 'Elements')]),
    type: paged([...tabRows('type').map(ctl), newRow('type'), ...fontRows]),
    // the palette first, then Any style and the shelf (review R29 M7: at 360 x 640 the palette had moved to page 2)
    colour: paged([
      ...(adv?.tabs.colour ?? []).map(ctl),
      named('any-style', 'Any style', anyRow),
      named('shelf', 'Shelf', shelfRow),
      ...chunk(colours, SWATCH_ROW).map((part, k) => named('colours', 'Your colours', <div class="swatches" data-row={'colours-' + k}>{part.map((d, j) => swatch(d, k * SWATCH_ROW + j))}</div>)),
      named('colours', 'Your colours', <div class="captioned" data-row="colour-reset">
        <button class="reset" data-testid="colour-reset" disabled={!edited} onClick={() => commit(resetColours)}><L t="Reset" /></button>
        <L t={warn ? 'Low contrast: text kept on a plate' : edited ? 'For this design only' : 'Tap a colour to change it'} c={warn ? 'hint warn' : 'hint'} />
        <div class="seg rerolls one">{rerollBtn('colour')}</div>
      </div>),
    ]),
    // the position of each slot's lead layer follows its row (spec 8.5, 8.6), and so does every other layer's place
    // where its level has more than one (review R17 S4)
    text: way === 'pages' ? paged([...advText, addRow]) : [byName(advTextNamed, undefined, addName)],
    // Simple's tabs: not in Advanced
    look: [],
    mood: [],
    // the treatment is on its tiles; the generated list adds the rest
    // then the Logo page (R31), reached by the Logo button of the first row
    photo: way === 'pages' ? [...photoAdv, ...paged(logoRows)] : paged([...photoAdvRows, ...logoRows]),
  };
  const simplePages: Partial<Record<Tab, ComponentChildren[]>> = { mood: moodPages, text: textPages, photo: photoPages, colour: colourPagesSimple, look: lookPages };
  const panel = advanced ? advPages[tab] : simplePages[tab] ?? moodPages;

  // the export sheet: which sizes this phone can make for the formats and file chosen, and what the file will be
  // a size not yet probed counts as one that works until the probe after paint says otherwise (review R16 M6); a size
  // that failed this session is greyed (review R16 S2)
  const expOk = useMemo(() => {
    if (sheet !== 'export') return [] as Size[];
    const all: Size[] = ['1x', '2x', '3x', 'print'];
    return all.filter((z) => sizes.every((f) => (z === 'print' && f !== 'A') || workingSizes(f, kind, [z], bleed && z === 'print', LIMITS, false).length > 0));
  }, [sheet, sizes, kind, bleed, expNote, probed]);
  useEffect(() => {
    if (sheet !== 'export') return;
    // one probe per idle moment once the sheet has painted, then the sheet again
    const idle = (f: () => void) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(f, { timeout: 200 }) : setTimeout(f, 30));
    let alive = true, any = false;
    const step = () => { if (!alive) return; if (probeQueued()) { any = true; idle(step); } else if (any) setProbed((p) => p + 1); };
    requestAnimationFrame(() => idle(step));
    return () => { alive = false; };
  }, [sheet, expOk]);
  useEffect(() => {
    if (sheet === 'export' && expOk.length && !expOk.includes(size)) setSize(expOk[expOk.length - 1]);
  }, [sheet, expOk]);
  // at most four lines (review R16 S4): the failure and the largest that works (just after a failure, at a size under
  // Print), or what cannot be made; the file; sRGB at Print; the photo. A tap on a choice clears the failure's note.
  const expLines = useMemo(() => {
    if (sheet !== 'export') return [] as string[];
    const out: string[] = [];
    const first = FORMAT_LIST.find((f) => sizes.includes(f)) ?? spec.format, b = bleed && size === 'print';
    const D = exportDims(first, size === 'print' && first !== 'A' ? '3x' : size, b);
    const cannot = (['1x', '2x', '3x', 'print'] as Size[]).filter((z) => (z !== 'print' || sizes.includes('A')) && !expOk.includes(z));
    if (expNote) out.push(...expNote.split('\n'));
    else if (cannot.length) out.push(`This phone cannot make ${cannot.map((z) => SIZE_LABEL[z]).join(', ')} as ${KIND_LABEL[kind]}${kind !== 'png' ? '; PNG may' : ''}`);
    // WebP carries no density, so its Print file does not open at A3 by itself (review R16 S1)
    out.push(size === 'print' ? `A3${kind === 'webp' ? ' (WebP holds no dpi)' : ' at 300 dpi'}, ${px(D.w, D.h)} px${b ? ', 3 mm bleed' : ''}` : sizes.length > 1 ? `${sizes.length} files, ${D.w} px wide` : `${px(D.w, D.h)} px`);
    if (size === 'print') out.push('sRGB: saturated colours print duller');
    const more: string[] = [];
    if (spec.photo) {
      // one line per photo drawn (R39: a Tiles design draws up to four), numbered where there are several
      const ns = photoNeeds({ ...spec, format: first }, { pairing: drawn.current?.pairing }, size === 'print' && first !== 'A' ? '3x' : size);
      for (const { k, need: n } of ns) more.push(`Photo${ns.length > 1 ? ' ' + (k + 1) : ''} ${px(...n.has)}, wants ${px(...n.wants)}${photoShort(n) ? ': drawn anyway' : ''}`);
    }
    // at most four lines (review R16 S4): where more are said the photos share lines two by two
    if (out.length + more.length > 4 && more.length > 1) for (let i = 0; i + 1 < more.length; i++) more.splice(i, 2, more.slice(i, i + 2).join(' · '));
    out.push(...more);
    if (spec.logo) {
      // a PNG logo, like the photo (spec 8.10); an SVG is drawn as vector at every size and needs no line
      const n = logoNeed({ ...spec, format: first }, { pairing: drawn.current?.pairing }, size === 'print' && first !== 'A' ? '3x' : size);
      if (n) out.push(`Logo ${px(...n.has)}, wants ${px(...n.wants)}${photoShort(n) ? ': drawn anyway' : ''}`);
    }
    // at most four lines (review R16 S4): the last two share one where more are said
    while (out.length > 4) out.splice(out.length - 2, 2, out.slice(-2).join(' · '));
    return out;
  }, [sheet, sizes, size, bleed, kind, expOk, expNote, spec]);


  /** Where the look has no other place for the format, the design has the one that was put on last (src/look.ts, `frame`). */
  const pickSizes = (next: Format[], first?: Format) => { setSizes(next); const f = first && next.includes(first) ? first : next.includes(spec.format) ? spec.format : next[0]; if (!LOOK.frame[desk ? 'desk' : 'phone'].includes('format') && f !== spec.format) set({ format: f }); };
  const expSizes: Size[] = sizes.includes('A') ? ['1x', '2x', '3x', 'print'] : ['1x', '2x', '3x'];
  const sizeRow = oneOf('Size', expSizes, size, (z) => {
    setExpNote('');
    // Print is A alone; the formats chosen before it come back with another size
    if (z === 'print') { beforePrint.current = sizes; pickSizes(['A']); } else if (size === 'print' && beforePrint.current) { pickSizes(beforePrint.current); beforePrint.current = null; }
    setSize(z);
  }, { off: (z) => !expOk.includes(z) });
  const fmtRow = someOf('Formats', FORMAT_LIST, sizes, (f) => {
    // the last one cannot be put off
    const next = sizes.includes(f) ? (sizes.length > 1 ? sizes.filter((x) => x !== f) : sizes) : [...sizes, f];
    pickSizes(next, f);
    setExpNote('');
    // Print is A3: a format other than A takes the largest screen size instead
    if (size === 'print' && next.some((x) => x !== 'A')) { beforePrint.current = null; setSize('3x'); }
  });
  /** A tap on a choice clears the line of a failure, on the chosen one too, of which the library says nothing. */
  const clearNote = (e: Event) => { if ((e.target as Element).closest('button')) setExpNote(''); };

  // under everything on a phone; on the desktop layout over the panel that it changes, for the eye and for the Tab key
  const tabBar = (
    <nav class="tabs" role="tablist" data-part="tabs" data-controlled {...onPart((d) => { if (fontShow) { setFontShow(false); setPages((p) => ({ ...p, type: fontPage })); } setTab(d.item.dataset.tab as Tab); })}>
      {(advanced ? ADV_TABS : SIMPLE_TABS).map((t) => (
        <button role="tab" data-el="tab" id={`tab-${t}`} aria-controls="panel" aria-selected={tab === t} tabIndex={tab === t ? 0 : -1} class={tab === t ? 'on' : ''} data-tab={t}><Icon n={t} /><L t={human(t)} /></button>
      ))}
    </nav>
  );

  const editedAt = spec.text.findIndex((l) => l.id === editing), layer = spec.text[editedAt] as TextLayer | undefined;
  const levelOne = oneOf<Level | undefined>('Level', LEVELS, layer?.level, (v) => { if (layer && v) onLevel(layer, v); });
  const openExport = () => { beforePrint.current = null; setSizes([spec.format]); if (size === 'print' && spec.format !== 'A') setSize('3x'); setExpNote(''); setSheet('export'); };
  openExportRef.current = openExport;
  const toAdvanced = (on: boolean) => { setAdvanced(on); setTab((t) => (on ? (ADV_TABS.includes(t) ? t : 'style') : SIMPLE_TABS.includes(t) ? t : 'mood')); };
  const given = (name: keyof typeof LOOK.slots) => LOOK.slots[name] !== undefined && <div class="place" data-slot={name} dangerouslySetInnerHTML={{ __html: LOOK.slots[name]! }} />;
  /** The parts that a look can put into the bar, the foot and the menu (src/look.ts). */
  const parts: Record<Part, () => ComponentChildren> = {
    name: () => <div class="wm" aria-label={NAME}>{NAME === 'rstr' ? <>rs<b>t</b>r</> : NAME}</div>,
    seed: () => <button class="seedchip" data-testid="seed" aria-label={flash === 'copied' ? 'Copied' : flash === 'copyfail' ? 'Copy failed' : `Copy seed #${seedCode(spec.seeds)}`} onClick={copySeed}><L t={flash === 'copied' ? 'Copied' : flash === 'copyfail' ? 'Copy failed' : `#${seedCode(spec.seeds)}`} /></button>,
    kept: () => <button class="kept" data-testid="kept" aria-label={`Kept: ${kept.length}`} onClick={() => setSheet('kept')}><Icon n="kept" /><L t={String(kept.length)} /></button>,
    advanced: () => <button class="adv" data-testid="advanced" aria-pressed={advanced} onClick={() => toAdvanced(!advanced)}><L t="Advanced" /></button>,
    back: () => <button class="act" data-testid="back" aria-label="Back" disabled={!doc.back.length} onClick={goBack}><Icon n="back" /></button>,
    shuffle: () => <button class="shuffle" data-testid="shuffle" onClick={doShuffle}><Icon n="shuffle" /><L t="Shuffle" /></button>,
    keep: () => <button class={flash === 'kept' ? 'act done' : 'act'} data-testid="keep" aria-label="Keep" onClick={keep}><Icon n="keep" /></button>,
    export: () => <button class="act" data-testid="export" aria-label="Export" disabled={!loaded} onClick={openExport}><Icon n="save" /></button>,
    menu: () => <button class="act" data-testid="menu" aria-label="Menu" aria-haspopup="dialog" onClick={() => setSheet('menu')}><Icon n="menu" /></button>,
    mode: () => { const one = oneOf('Mode', [false, true], advanced, toAdvanced); return <div class="seg" {...one.row}>{['Simple', 'Advanced'].map((w, i) => <button class={advanced === !!i ? 'on' : ''} {...one.item(i)} data-advanced={i}><L t={w} /></button>)}</div>; },
    full: () => <button class="act" data-testid="full" aria-label="Full-size preview" disabled={!loaded} onClick={() => { closeSheet(); openPreview(); }}><Icon n="expand" /></button>,
    fonts: () => <button class="act" data-testid="to-fonts" aria-label="Your own fonts" onClick={() => { closeSheet(); toAdvanced(true); setTab('type'); setPages((p) => ({ ...p, type: fontPage })); setControl((c) => ({ ...c, type: 'fonts' })); }}><Icon n="type" /></button>,
    privacy: () => <a class="link" href="privacy.html" target="_blank" rel="noopener"><L t="Privacy" /></a>,
  };
  const some = (list: Part[]) => list.map((p) => <Fragment key={p}>{parts[p]()}</Fragment>);
  const places: Record<Place, () => ComponentChildren> = {
    bar: () => <header>{given('bar-start')}{some(LOOK.bar)}{given('bar-end')}</header>,
    // the two file inputs stand beside it, out of sight
    stage: () => (
      <>
        <input ref={fileIn} type="file" accept="image/*" hidden data-testid="photo-input" onChange={onFile} />
        <input ref={logoIn} type="file" accept="image/png,image/svg+xml,.svg,.png" hidden data-testid="logo-input" onChange={onLogoFile} />
        <div class={note || saveNote ? 'stage noted' : 'stage'}>
          {/* a tap on the design opens the full-size preview, as the expand button does (spec 10.1, R28) */}
          {/* only a tap: a pointer that moved less than 10 px between down and up (review R28 M4) */}
          <canvas ref={cv} data-testid="stage" role="img" aria-label={`Poster: ${wordsOf(spec)}`} onPointerDown={(e) => { stageDown.current = [e.clientX, e.clientY]; }}
            onClick={(e) => { const d = stageDown.current; stageDown.current = null; if (d && isTap(e.clientX - d[0], e.clientY - d[1])) openPreview(); }} />
          <button class="expand" data-testid="expand" aria-label="Full-size preview" disabled={!loaded} onClick={openPreview}><Icon n="expand" /></button>
          {(note || saveNote) && (
            <div class="note" role="status">
              {saveNote && <span data-testid="save-note">{saveNote}</span>}
              {saveNote && note && ' · '}
              {note && <span data-testid="font-note">{note}</span>}
            </div>
          )}
        </div>
      </>
    ),
    format: () => seg('Format', FORMAT_LIST.map((f) => [f, f, FORMAT_ICON[f]] as Opt<Format>), spec.format, (f) => set({ format: f }), 'data-format', true),
    locks: () => (
      <div class="locks" role="group" aria-label="Locks">
        {FACETS.map((f) => (
          <button class={locks[f] ? 'lock on' : 'lock'} aria-pressed={locks[f]} data-lock={f} onClick={() => setLocks((l) => ({ ...l, [f]: !l[f] }))}>
            <span class="top"><Icon n={locks[f] ? 'lock' : 'unlock'} of={f} /><L t={FACET_LABEL[f]} /></span>
            <L t={value(f)} c="val" />
          </button>
        ))}
      </div>
    ),
    tabs: () => <Lane>{tabBar}</Lane>,
    panel: () => <Panel tab={tab} pages={panel} page={advanced && tab === 'type' && fontShow ? fontPage : tab === 'text' && newPage >= 0 ? newPage : pages[tab]} setPage={setPage} />,
    foot: () => <div class="actions">{some(LOOK.foot)}</div>,
  };

  return (
    // a button hears a held Enter one time: each repeat would be a tap (30 of them push each older design out of Back)
    <div class={sheet ? 'app sheeted' : 'app'} onKeyDown={(e) => { if (e.repeat && e.key === 'Enter' && (e.target as Element).closest('button')) e.preventDefault(); }}>
      {LOOK.frame[desk ? 'desk' : 'phone'].map((p) => <Fragment key={p}>{places[p]()}</Fragment>)}
      {preview && <Preview spec={spec} scene={scene} stage={cv} use={() => ({ pairing: drawn.current?.pairing })} idle={() => pending.current}
        onShuffle={doShuffle} onBack={goBack} onClose={closePreview} mouse={desk && mouse} hooks={previewHooks} />}
      {/* the look of the scrim; the sheet over it is a modal dialog, so the library hears the tap (src/lib/sheet.js) */}
      {sheet && <div class="scrim" data-testid="scrim" />}
      {sheet === 'export' && (
        <SheetPart name="export-sheet" label="Export" onClose={closeSheet}>
          <div class="sheethead"><L t="Export" c="title" /><button class="act" data-testid="close" data-el="close" aria-label="Close"><Icon n="close" /></button></div>
          <div class="captioned" data-row="formats">
            <L t="Formats" c="cap" />
            <div class="seg" {...fmtRow.row}>
              {FORMAT_LIST.map((f, i) => <button class={sizes.includes(f) ? 'on' : ''} {...fmtRow.item(i)} data-fmt={f}><Icon n={FORMAT_ICON[f]} /><L t={f} /></button>)}
            </div>
          </div>
          <div class="captioned" data-row="size" onClick={clearNote}>
            <L t="Size" c="cap" />
            <div class="seg" {...sizeRow.row}>
              {expSizes.map((z, i) => (
                <button class={size === z ? 'on' : ''} {...sizeRow.item(i)} data-size={z}><Icon n={SIZE_ICON[z]} /><L t={SIZE_LABEL[z]} /></button>
              ))}
            </div>
          </div>
          {size === 'print' && (
            <div class="captioned" data-row="bleed" onClick={clearNote}>
              <L t="Bleed" c="cap" />
              {seg('Bleed', [['off', 'Off', 'off'], ['3mm', '3 mm', 'bleed']], bleed ? '3mm' : 'off', (v) => { setExpNote(''); setBleed(v === '3mm'); }, 'data-bleed', true)}
            </div>
          )}
          <div class="captioned" data-row="file" onClick={clearNote}>
            <L t="File" c="cap" />
            {seg('File', KINDS, kind, (k) => { setExpNote(''); setKind(k); }, 'data-kind')}
          </div>
          <div class="expinfo" data-testid="export-info">
            {expLines.map((t, i) => <L t={t} c={i === 0 && expNote ? 'hint warn' : 'hint'} min={INFO_MIN} />)}
          </div>
          <div class="go" style={{ '--at': making ? making[0] / making[1] : 0 }}>
            <button ref={saveBtn} class="primary" data-testid="save" disabled={busy} onClick={save}><Icon n="save" /><L t={busy ? (making ? `Making… ${making[0]} of ${making[1]}` : 'Making…') : `Save ${sizes.length} ${sizes.length === 1 ? 'file' : 'files'}`} /></button>
            {shares && <button class="act" data-testid="share" aria-label="Share" disabled={busy} onClick={share}><Icon n="share" /></button>}
          </div>
        </SheetPart>
      )}
      {sheet === 'kept' && (
        <SheetPart name="kept-sheet" label="Kept" onClose={closeSheet} drawn={keptDrawn}>
          <div class="sheethead"><L t={`Kept · ${kept.length}`} c="title" />{/* Google asks for it (docs/play/README.md). A window of its own: the design stays open */}<a class="link" href="privacy.html" target="_blank" rel="noopener"><L t="Privacy" /></a><button class={dropping ? 'act on' : 'act'} data-testid="kept-bin" aria-label="Delete" aria-pressed={dropping} disabled={!kept.length} onClick={() => setDropping((x) => !x)}><Icon n="remove" /></button><button class="act" data-testid="close" data-el="close" aria-label="Close" autofocus><Icon n="close" /></button></div>
          {kept.length ? (
            <div class="keptgrid">
              {Array.from({ length: KEPT_PAGE }, (_, j) => {
                const i = keptPage * KEPT_PAGE + j;
                if (!kept[i]) return <span class="cell" />;
                return (
                  <button class="cell" data-kept={i} aria-label={`${dropping ? 'Delete' : 'Kept'} design ${i + 1}: ${wordsOf(kept[i])}`}
                    onPointerDown={(e) => { if (e.button) return; /* the right button of a mouse holds nothing */ hold.current.fired = false; hold.current.on = kept[i]; clearTimeout(hold.current.t); hold.current.t = window.setTimeout(() => { hold.current.fired = true; deleteKept(kept[i]); }, 600); }}
                    onPointerUp={() => clearTimeout(hold.current.t)} onPointerLeave={() => clearTimeout(hold.current.t)} onPointerCancel={() => clearTimeout(hold.current.t)}
                    onContextMenu={(e) => e.preventDefault()}
                    onClick={() => { if (!hold.current.fired) { const s = hold.current.on ?? kept[i]; if (dropping) dropKept(s, i); else openKept(s); } hold.current.fired = false; hold.current.on = undefined; }}>
                    <canvas key={JSON.stringify(kept[i])} ref={(c) => { keptCv.current[j] = c; }} />
                  </button>
                );
              })}
            </div>
          ) : <div class="empty"><L t="Nothing kept yet" /></div>}
          {/* the library's pager: a button at an end is off and keeps the focus. With one page there is nothing to turn, and no stop of the Tab key */}
          <div class="pager" role="group" aria-label="Pages" data-part="pager" data-controlled data-at={keptPage + 1} data-count={keptPages} {...onPart((d) => setKeptPage((d.at as number) - 1))}>
            <button class="act" data-testid="kept-prev" data-step="-1" aria-label="Previous page" aria-disabled={keptPage === 0} disabled={keptPages < 2}><Icon n="prev" /></button>
            <L t={kept.length ? `${keptPage + 1} / ${keptPages} · ${dropping ? 'tap deletes' : 'tap opens, hold deletes'}` : 'Keep saves the design here'} c="hint" />
            <button class="act" data-testid="kept-next" data-step="1" aria-label="Next page" aria-disabled={keptPage >= keptPages - 1} disabled={keptPages < 2}><Icon n="next" /></button>
          </div>
        </SheetPart>
      )}
      {/* the doors that only a look with a menu, or with a door for a layer, has */}
      {sheet === 'menu' && (
        <SheetPart name="menu-sheet" label="Menu" onClose={closeSheet}>
          <div class="sheethead"><L t={NAME} c="title" /><button class="act" data-testid="close" data-el="close" aria-label="Close" autofocus><Icon n="close" /></button></div>
          {LOOK.menu.map((p) => <div class="captioned way" key={p} data-row={`menu-${p}`}><L t={MENU_WORD[p] ?? p} c="cap" />{parts[p]()}</div>)}
          {given('menu-end')}
        </SheetPart>
      )}
      {sheet === 'layer' && layer && (
        <SheetPart name="layer-sheet" label={LEVEL_SAID(layer.level)} onClose={closeSheet}>
          <div class="sheethead"><L t={LEVEL_SAID(layer.level)} c="title" /><button class="act" data-testid="close" data-el="close" aria-label="Close" autofocus><Icon n="close" /></button></div>
          <div class="captioned" data-row="layer-level"><L t="Level" c="cap" /><Lane><div class="seg" {...levelOne.row}>{LEVELS.map((v, i) => <button class={v === layer.level ? 'on' : ''} {...levelOne.item(i)} data-level-to={v}><L t={LEVEL_SAID(v)} /></button>)}</div></Lane></div>
          <div class="captioned" data-row="layer-on"><L t="On the poster" c="cap" />{seg('On the poster', [['on', 'On', 'check'], ['off', 'Off', 'off']], layer.on ? 'on' : 'off', () => commit((s) => toggleLayer(s, layer.id)), 'data-on')}</div>
          <div class="captioned" data-row="layer-order"><L t="Order" c="cap" /><div class="seg" role="group" aria-label="Order">
            {([[-1, 'Move up'], [1, 'Move down']] as [-1 | 1, string][]).map(([by, w]) => <button data-move={by} aria-disabled={!spec.text[editedAt + by]} onClick={() => { if (spec.text[editedAt + by]) commit((s) => moveLayer(s, layer.id, by)); }}><L t={w} /></button>)}
          </div></div>
          <div class="captioned" data-row="layer-remove"><div class="seg"><button data-remove={layer.id} onClick={() => { closeSheet(); commit((s) => removeLayer(s, layer.id)); }}><Icon n="remove" /><L t="Remove this layer" /></button></div></div>
        </SheetPart>
      )}
    </div>
  );
}

