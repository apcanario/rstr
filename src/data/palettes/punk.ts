import type { Palette } from './types';
/**
 * Punk / Zine (spec 5, 5.1, 8.17, R37): the style's own palettes and its set on the Movement shelf, from `docs/design/punkzine.md` 5
 * (the design chat's values; no source gives one). `ground` is the sheet, `paper` what is cut out and laid on it, so a scrap is seen
 * on the sheet: the grounds are a step darker than in the note. The dark forms are R37's: a black sheet, pale scraps and one loud
 * colour. Dayglo and Pink sheet are the fluorescent sheets; on Xerox there is no spot, the accent is the ink.
 */
export const PUNK: Palette[] = [
  { id: 'punk-xerox', name: 'Xerox',
    light: { ground: '#D9D7D1', ink: '#121212', accent: '#121212', accent2: '#6B6B68', paper: '#F8F7F3' },
    dark: { ground: '#111111', ink: '#F1F0EB', accent: '#F1F0EB', accent2: '#8E8E8A', paper: '#F1F0EB' } },
  { id: 'punk-dayglo', name: 'Dayglo',
    light: { ground: '#FFE600', ink: '#111111', accent: '#FF3B5C', accent2: '#111111', paper: '#FBFAF4' },
    dark: { ground: '#111111', ink: '#F6F3E6', accent: '#FFE600', accent2: '#FF3B5C', paper: '#F6F3E6' } },
  { id: 'punk-pink', name: 'Pink sheet',
    light: { ground: '#FF5CAA', ink: '#111111', accent: '#2BD67B', accent2: '#111111', paper: '#FBF9F6' },
    dark: { ground: '#111111', ink: '#F7F1F3', accent: '#FF4FA3', accent2: '#2BD67B', paper: '#F7F1F3' } },
  { id: 'punk-newsprint', name: 'Newsprint',
    light: { ground: '#CDC5B2', ink: '#1A1917', accent: '#C81F15', accent2: '#1A1917', paper: '#F3EFE4' },
    dark: { ground: '#1A1917', ink: '#E6DFCF', accent: '#F5483B', accent2: '#8E8778', paper: '#E6DFCF' } },
  { id: 'punk-fluoro-pink', name: 'Fluoro pink',
    light: { ground: '#DFDCD4', ink: '#121212', accent: '#FF2E93', accent2: '#121212', paper: '#FAF9F5' },
    dark: { ground: '#121212', ink: '#F2F0EA', accent: '#FF2E93', accent2: '#8A8A86', paper: '#F2F0EA' } },
  { id: 'punk-fluoro-green', name: 'Fluoro green',
    light: { ground: '#DDDBD2', ink: '#111111', accent: '#39E75F', accent2: '#111111', paper: '#FAF9F4' },
    dark: { ground: '#111111', ink: '#F0EFE9', accent: '#39E75F', accent2: '#8A8A86', paper: '#F0EFE9' } },
  { id: 'punk-fluoro-orange', name: 'Fluoro orange',
    light: { ground: '#E0DBCF', ink: '#131313', accent: '#FF5A1F', accent2: '#131313', paper: '#FAF7F0' },
    dark: { ground: '#131313', ink: '#F1EEE6', accent: '#FF5A1F', accent2: '#8A8780', paper: '#F1EEE6' } },
  { id: 'punk-red', name: 'Red',
    light: { ground: '#DBD6CB', ink: '#141414', accent: '#D91A1A', accent2: '#F7D417', paper: '#F8F5EE' },
    dark: { ground: '#141414', ink: '#EDE9E0', accent: '#F53A35', accent2: '#F7D417', paper: '#EDE9E0' } },
];
