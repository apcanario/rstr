import type { Palette } from './types';
/**
 * Art Deco (spec 5, 5.1, 8.16, R36): the style's own palettes and its set on the Movement shelf. The light forms are the starting
 * values of `docs/design/artdeco.md` 5 (the design chat's own; no source gives a value). The dark forms are R36's, written by
 * hand: a black or a deep colour with one metal or one loud colour beside it. A gold on a light ground is for shapes only.
 */
export const ARTDECO: Palette[] = [
  { id: 'artdeco-gilt', name: 'Gilt',
    light: { ground: '#F3EBD8', ink: '#14110D', accent: '#B8892B', accent2: '#6E6657' },
    dark: { ground: '#100E0B', ink: '#F3EBD8', accent: '#D3A544', accent2: '#8D8470' } },
  { id: 'artdeco-jade', name: 'Jade',
    light: { ground: '#EFE9DA', ink: '#10231E', accent: '#1F7A62', accent2: '#B8892B' },
    dark: { ground: '#0C2620', ink: '#EFE9DA', accent: '#D0A548', accent2: '#3E9B80' } },
  { id: 'artdeco-lacquer', name: 'Lacquer',
    light: { ground: '#F2E8D5', ink: '#17100E', accent: '#B3261E', accent2: '#B8892B' },
    dark: { ground: '#130E0C', ink: '#F2E8D5', accent: '#D23A2C', accent2: '#CDA14A' } },
  { id: 'artdeco-sapphire', name: 'Sapphire',
    light: { ground: '#EEE9DC', ink: '#0F1C3A', accent: '#1F3F8F', accent2: '#B8892B' },
    dark: { ground: '#0D1730', ink: '#EEE9DC', accent: '#D2A84C', accent2: '#4F74C9' } },
  { id: 'artdeco-silver', name: 'Silver',
    light: { ground: '#E9EAEA', ink: '#121416', accent: '#6F7B86', accent2: '#B03A2E' },
    dark: { ground: '#111315', ink: '#E9EAEA', accent: '#A9B4BD', accent2: '#CC4A3B' } },
  { id: 'artdeco-coral', name: 'Coral',
    light: { ground: '#F6E3D3', ink: '#1E2A33', accent: '#E07A5F', accent2: '#3D9A9B' },
    dark: { ground: '#17222A', ink: '#F6E3D3', accent: '#E8856B', accent2: '#4AA8A9' } },
  { id: 'artdeco-ebony', name: 'Ebony',
    light: { ground: '#F5F0E1', ink: '#0E0D0C', accent: '#8A6A3B', accent2: '#C9B88E' },
    dark: { ground: '#0E0D0C', ink: '#F5F0E1', accent: '#C9B88E', accent2: '#8A6A3B' } },
  { id: 'artdeco-plum', name: 'Plum',
    light: { ground: '#F0E6E2', ink: '#24121F', accent: '#6B2D5C', accent2: '#B8892B' },
    dark: { ground: '#24121F', ink: '#F0E6E2', accent: '#D0A24A', accent2: '#A4578F' } },
];
