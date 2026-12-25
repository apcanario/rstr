import type { Palette } from './types';
/**
 * De Stijl (spec 5, 5.1, 8.14, R34): the style's own palettes and its set on the Movement shelf. The light forms are the
 * starting values of `docs/design/destijl.md` 5 (the design chat's own, from the words red, yellow, blue, black, white,
 * grey; no source gives a value). The dark forms are R34's, written by hand: the paper becomes a near black and the ink
 * the paper, so the bars are light; a blue too dark to show there is lifted. Roles: `accent` red, `accent2` yellow,
 * `accent3` blue; three of the eight leave one primary out and put a grey in its role. The grey field is not a role: it
 * is mixed from ground and ink (parts/shared/destijl.ts).
 */
export const DESTIJL: Palette[] = [
  { id: 'destijl-primary', name: 'Primary',
    light: { ground: '#F4F2EC', ink: '#111111', accent: '#D5281E', accent2: '#F4C80F', accent3: '#1C3F94' },
    dark: { ground: '#111111', ink: '#F4F2EC', accent: '#D5281E', accent2: '#F4C80F', accent3: '#3A66C8' } },
  { id: 'destijl-studio', name: 'Studio',
    light: { ground: '#EDE8DC', ink: '#1A1A18', accent: '#B9301F', accent2: '#E3B62A', accent3: '#27457E' },
    dark: { ground: '#1A1A18', ink: '#EDE8DC', accent: '#C23A28', accent2: '#E3B62A', accent3: '#4A6FB0' } },
  { id: 'destijl-bright', name: 'Bright',
    light: { ground: '#FAFAF7', ink: '#0C0C0C', accent: '#E8291C', accent2: '#FFD60A', accent3: '#0E47B5' },
    dark: { ground: '#0C0C0C', ink: '#FAFAF7', accent: '#E8291C', accent2: '#FFD60A', accent3: '#2F6BE0' } },
  { id: 'destijl-leck', name: 'Leck',
    light: { ground: '#F6F3EA', ink: '#222222', accent: '#CE3A2B', accent2: '#EBC636', accent3: '#3156A3' },
    dark: { ground: '#1C1C1E', ink: '#F6F3EA', accent: '#CE3A2B', accent2: '#EBC636', accent3: '#5079C9' } },
  { id: 'destijl-grey', name: 'Grey ground',
    light: { ground: '#D8D7D2', ink: '#111111', accent: '#D5281E', accent2: '#F4C80F', accent3: '#1C3F94' },
    dark: { ground: '#2C2C2B', ink: '#E4E3DE', accent: '#D93A2F', accent2: '#F4C80F', accent3: '#5B84DA' } },
  { id: 'destijl-red-yellow', name: 'Red and yellow',
    light: { ground: '#F4F2EC', ink: '#111111', accent: '#D5281E', accent2: '#F4C80F', accent3: '#8F9092' },
    dark: { ground: '#111111', ink: '#F4F2EC', accent: '#D5281E', accent2: '#F4C80F', accent3: '#76777A' } },
  { id: 'destijl-blue-yellow', name: 'Blue and yellow',
    light: { ground: '#F4F2EC', ink: '#111111', accent: '#1C3F94', accent2: '#F4C80F', accent3: '#8F9092' },
    dark: { ground: '#111111', ink: '#F4F2EC', accent: '#3A66C8', accent2: '#F4C80F', accent3: '#76777A' } },
  { id: 'destijl-red-blue', name: 'Red and blue',
    light: { ground: '#F4F2EC', ink: '#111111', accent: '#D5281E', accent2: '#8F9092', accent3: '#1C3F94' },
    dark: { ground: '#111111', ink: '#F4F2EC', accent: '#D5281E', accent2: '#76777A', accent3: '#3A66C8' } },
];
