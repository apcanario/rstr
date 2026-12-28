/**
 * Review R30 S4 (spec 10.1: every option of a segmented row carries an icon; a label is never the only cue): over
 * designs of every style and dialect, no option of a segmented Advanced row shows the generic `tune` glyph, and within
 * a row of a fixed vocabulary no two options share an icon. Layouts and dialects, whose names are the content, carry
 * their control's icon (spec 10.1).
 */
import { describe, expect, test } from 'vitest';
import { advancedOf } from '../src/engine/advanced';
import { solve } from '../src/engine/layout';
import { stubMeasure } from '../src/engine/measure';
import { jpSpec, specs } from '../src/engine/proof';
import type { Spec } from '../src/engine/spec';
import { STYLES } from '../src/engine/styles';
import { optionIcon } from '../src/app/optionIcon';
import { ICONS } from '../src/app/icons';

/** Segmented rows whose options share their control's icon by rule (spec 10.1). */
const BY_CONTROL = ['pick.layout', 'pick.dialect'];
const SEG_MAX = 4;

describe('icons of segmented options (spec 10.1, review R30 S4)', () => {
  test('no segmented option of an Advanced row shows the generic icon; a fixed vocabulary gives each option its own', () => {
    const generic: string[] = [], shared: string[] = [], missing: string[] = [], rows = new Set<string>();
    // an all-Japanese title in Swiss and Brutalist, so the Setting row (layout.vertical, spec 8.11) is walked too (bundle 14 S2)
    const walks: { style: string; d: string | null; list: Spec[] }[] = [];
    for (const style of ['swiss', 'brutal', 'pomo', 'vapor', 'tiles', 'bauhaus', 'destijl', 'constructivist', 'artdeco', 'punk'] as const) for (const d of [null, ...(STYLES[style].parts.layout.dialects ?? [])]) {
      walks.push({ style, d, list: [...specs({ styles: [style], formats: ['1:1', '3:4', '9:16', 'A'], n: 6, variants: 'cycle', pick: { dialect: d } }), ...(style === 'vapor' ? specs({ first: true, styles: [style], formats: ['1:1', '3:4', '9:16', 'A'], n: 6, variants: 'cycle' }) : [])] });
    }
    for (const style of ['swiss', 'brutal'] as const) walks.push({ style, d: 'jp', list: [0, 2, 4, 6].map((i) => jpSpec(style, '3:4', i, { kind: 'all' })) });
    for (const { style, d, list } of walks) {
      for (const s of list) {
        const a = advancedOf(s, solve(s, stubMeasure).scene);
        for (const c of [...Object.values(a.tabs).flat(), ...Object.values(a.positions), ...Object.values(a.layerPlaces)]) {
          if (!c || c.kind !== 'choice' || c.options.length > SEG_MAX) continue;
          rows.add(c.id.replace(/^layer\..*/, 'layer'));
          const icons = c.options.map((o) => optionIcon(c.id, o.v, o.label));
          for (const [i, o] of c.options.entries()) {
            if (icons[i] === 'tune') generic.push(`${style} ${d} ${c.id} ${JSON.stringify(o.v)}`);
            if (!(icons[i] in ICONS)) missing.push(`${c.id} ${icons[i]}`);
          }
          if (!BY_CONTROL.includes(c.id) && new Set(icons).size !== icons.length) shared.push(`${style} ${d} ${c.id}: ${icons.join(',')}`);
        }
      }
    }
    expect([...new Set(generic)]).toEqual([]);
    expect([...new Set(shared)]).toEqual([]);
    expect(missing).toEqual([]);
    // the rows the review named are among those walked
    for (const id of ['pos.title', 'pos.subtitle', 'pos.info', 'pos.caption', 'graphics.cut', 'graphics.cutShape', 'type.fill', 'pick.dialect', 'pick.layout', 'vapor.extras', 'layout.flag', 'layout.vertical']) expect(rows.has(id), id).toBe(true);
  }, 600000);
  test('Swiss axis columns, every cut shape, and every flag label have their own icon', () => {
    expect([0, 1, 2].map((v) => optionIcon('layout.axis', v))).toEqual(['n1', 'n2', 'n3']);
    expect(['disc', 'column', 'band', 'block', 'strip'].map((v) => optionIcon('graphics.cutShape', v)).includes('tune')).toBe(false);
    for (const l of ['Inset', 'Bleed', 'Low', 'Top', 'Right', 'Left']) expect(optionIcon('layout.flag', 0, l), l).not.toBe('tune');
  });
});
