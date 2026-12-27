import type { Palette } from './types';
/**
 * Constructivist (spec 5, 5.1, 8.15, R35): the style's own palettes and its set on the Movement shelf. The light forms are the
 * starting values of `docs/design/constructivist.md` 5 (the design chat's own, from the words paper, black, red; no source
 * gives a value). The dark forms are R35's, written by hand: the paper becomes a warm near black and the ink the paper.
 */
export const CONSTRUCTIVIST: Palette[] = [
  { id: 'constructivist-agit', name: 'Agit',
    light: { ground: '#EFE6D2', ink: '#15120F', accent: '#D22B1E', accent2: '#8D877B' },
    dark: { ground: '#15120F', ink: '#EFE6D2', accent: '#DB3324', accent2: '#8D877B' } },
  { id: 'constructivist-tricolour', name: 'Tricolour',
    light: { ground: '#F1E9D6', ink: '#131110', accent: '#D12C20', accent2: '#E9B321' },
    dark: { ground: '#131110', ink: '#F1E9D6', accent: '#DA3527', accent2: '#E9B321' } },
  { id: 'constructivist-primary', name: 'Primary',
    light: { ground: '#E9E2D0', ink: '#121212', accent: '#D4281C', accent2: '#2A5CA6', accent3: '#EDBA1E' },
    dark: { ground: '#121212', ink: '#E9E2D0', accent: '#DC3426', accent2: '#4578C8', accent3: '#EDBA1E' } },
  { id: 'constructivist-red-field', name: 'Red field',
    light: { ground: '#B5231A', ink: '#F6EFDD', accent: '#14110E', accent2: '#F6EFDD' },
    dark: { ground: '#7E1510', ink: '#F6EFDD', accent: '#120D0B', accent2: '#F6EFDD' } },
  { id: 'constructivist-grey', name: 'Grey',
    light: { ground: '#CFC8B8', ink: '#141414', accent: '#C3281C', accent2: '#F3EEDF' },
    dark: { ground: '#2B2A27', ink: '#E2DCCC', accent: '#DC4031', accent2: '#0F0E0D' } },
  { id: 'constructivist-green', name: 'Green',
    light: { ground: '#EEE6D3', ink: '#14130F', accent: '#D32B1E', accent2: '#2F6B4A' },
    dark: { ground: '#14130F', ink: '#EEE6D3', accent: '#DB3527', accent2: '#4B9269' } },
  { id: 'constructivist-orange', name: 'Orange',
    light: { ground: '#EFE7D4', ink: '#15120F', accent: '#E3541C', accent2: '#7A7468' },
    dark: { ground: '#15120F', ink: '#EFE7D4', accent: '#E3541C', accent2: '#8E887B' } },
  { id: 'constructivist-newsprint', name: 'Newsprint',
    light: { ground: '#DDD3BC', ink: '#1B1815', accent: '#B9281C', accent2: '#F2ECDD' },
    dark: { ground: '#1B1815', ink: '#DDD3BC', accent: '#CC3828', accent2: '#8C8473' } },
];
