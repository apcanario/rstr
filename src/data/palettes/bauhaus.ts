import type { Palette } from './types';
/**
 * Bauhaus / New Typography (spec 5, 5.1, 8.13, R33): the style's own palettes and its set on the Movement shelf. The light
 * forms are the starting values of `docs/design/bauhaus.md` 5 (the design chat's own, written from the words of the
 * sources: paper, black, red; the three primaries; no source gives a colour value). The dark forms are R33's, written by
 * hand: the paper becomes a deep ground of the same family and the ink the paper; an accent too dark to show on the deep
 * ground is lifted (blue, black). Roles: `accent` the square, `accent2` the triangle, `accent3` the circle (Dessau);
 * Neue reads `accent` alone. Text is set in ink on the ground only, so ink on ground reaches 4.5:1 in every form (tested).
 */
export const BAUHAUS: Palette[] = [
  { id: 'bauhaus-dessau', name: 'Primaries',
    light: { ground: '#F1ECE0', ink: '#141414', accent: '#D62B1F', accent2: '#F2C417', accent3: '#1F4E9E' },
    dark: { ground: '#141414', ink: '#F1ECE0', accent: '#D62B1F', accent2: '#F2C417', accent3: '#3D6FC4' } },
  { id: 'bauhaus-press', name: 'Press',
    light: { ground: '#F4F1EA', ink: '#111111', accent: '#D12A1E', accent2: '#9A9892', accent3: '#111111' },
    dark: { ground: '#111111', ink: '#F4F1EA', accent: '#D12A1E', accent2: '#6E6C67', accent3: '#F4F1EA' } },
  { id: 'bauhaus-kraft', name: 'Kraft',
    light: { ground: '#D9C7A3', ink: '#1A1714', accent: '#B92A1A', accent2: '#F0E9DA', accent3: '#2B4C7E' },
    dark: { ground: '#2A231B', ink: '#E8D9B8', accent: '#C8341F', accent2: '#F0E9DA', accent3: '#5A7FB5' } },
  { id: 'bauhaus-yellow', name: 'Yellow sheet',
    light: { ground: '#F0C419', ink: '#141414', accent: '#C9281C', accent2: '#F5F1E6', accent3: '#1D3F8A' },
    dark: { ground: '#1A1608', ink: '#F0C419', accent: '#D6301F', accent2: '#F5F1E6', accent3: '#3D63B8' } },
  { id: 'bauhaus-blue', name: 'Blue sheet',
    light: { ground: '#1F4E9E', ink: '#F4F0E4', accent: '#F2C417', accent2: '#D62B1F', accent3: '#F4F0E4' },
    dark: { ground: '#0E1F40', ink: '#F4F0E4', accent: '#F2C417', accent2: '#D62B1F', accent3: '#6F95D6' } },
  { id: 'bauhaus-red', name: 'Red sheet',
    light: { ground: '#B8241A', ink: '#F7F3E8', accent: '#141414', accent2: '#F2C417', accent3: '#F7F3E8' },
    dark: { ground: '#2A0906', ink: '#F7F3E8', accent: '#E23A2C', accent2: '#F2C417', accent3: '#B8B2A6' } },
  { id: 'bauhaus-grey', name: 'Grey',
    light: { ground: '#CFCDC6', ink: '#141414', accent: '#C9281C', accent2: '#F2C417', accent3: '#1F4E9E' },
    dark: { ground: '#2B2A27', ink: '#E6E4DE', accent: '#D62B1F', accent2: '#F2C417', accent3: '#4A78C8' } },
  { id: 'bauhaus-orange', name: 'Orange',
    light: { ground: '#F1ECE0', ink: '#141414', accent: '#E8641B', accent2: '#141414', accent3: '#8C8C88' },
    dark: { ground: '#141414', ink: '#F1ECE0', accent: '#E8641B', accent2: '#F1ECE0', accent3: '#8C8C88' } },
];
