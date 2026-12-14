import type { Palette } from './types';
/**
 * Tiles (spec 5, 8.12, R38): each palette carries `fields`, five to eight flat colours per form, one per tile; `ground` is
 * the paper and one more field; `accent`, `accent2` and `accent3` are the first three fields, so every reader of roles
 * works unchanged. Each field takes `ink` as its text colour where ink reaches 4.5:1 on it, else `ground` (at most two
 * per form). The fields that take ink sit within 25 of 100 in OKLCH L of each other, so many hues read as one tone
 * (tiles.md 2). The first is the sketch's (refs/tiles-sketch.html): yellow, pink, blue, orange, green, violet on cream
 * with black. Dark forms: the paper is the deep ground and the ink light. Written by hand; the rest are new (R38).
 */
export const TILES: Palette[] = [
  { id: 'sketch', name: 'Sketch',
    light: { ground: '#F1E9DA', ink: '#0B0B0B', accent: '#F2B94B', accent2: '#E0559F', accent3: '#2743C7', fields: ['#F2B94B', '#E0559F', '#2743C7', '#F0663A', '#5FA86A', '#A070E0'] },
    dark: { ground: '#141312', ink: '#F1E9DA', accent: '#8A5A08', accent2: '#9E2A66', accent3: '#2743C7', fields: ['#8A5A08', '#9E2A66', '#2743C7', '#A8401C', '#2F6B3F', '#5C3B9E'] } },
  { id: 'civic', name: 'Civic',
    light: { ground: '#F4F1EA', ink: '#111111', accent: '#4FA3E0', accent2: '#7CC47A', accent3: '#F5A13C', fields: ['#4FA3E0', '#7CC47A', '#F5A13C', '#F2D24B', '#E8836F', '#B8B6B0', '#1F4E8C'] },
    dark: { ground: '#0F1620', ink: '#F4F1EA', accent: '#1F5C93', accent2: '#2F6E3A', accent3: '#9A5410', fields: ['#1F5C93', '#2F6E3A', '#9A5410', '#7A6410', '#A3402C', '#4A4844', '#F2D24B'] } },
  { id: 'orchard', name: 'Orchard',
    light: { ground: '#F3EEE2', ink: '#101010', accent: '#E9B44C', accent2: '#9BC53D', accent3: '#E86A4E', fields: ['#E9B44C', '#9BC53D', '#E86A4E', '#8FB8DE', '#D98CB3', '#C2A67A'] },
    dark: { ground: '#15120D', ink: '#F3EEE2', accent: '#8E6418', accent2: '#4C6A16', accent3: '#9C3A26', fields: ['#8E6418', '#4C6A16', '#9C3A26', '#2F5C86', '#8A3E66', '#6A5534'] } },
  { id: 'riviera', name: 'Riviera',
    light: { ground: '#F6F0E6', ink: '#0E0E10', accent: '#F28C6B', accent2: '#5DB7C9', accent3: '#F5C95C', fields: ['#F28C6B', '#5DB7C9', '#F5C95C', '#8DCB9A', '#C79BE0', '#0F3D66'] },
    dark: { ground: '#0C1A24', ink: '#F6F0E6', accent: '#A84A2E', accent2: '#1F6A79', accent3: '#7A5C10', fields: ['#A84A2E', '#1F6A79', '#7A5C10', '#2E6E44', '#6E3E8E', '#F5C95C'] } },
  { id: 'signal', name: 'Signal',
    light: { ground: '#F2F0EC', ink: '#0A0A0A', accent: '#FF5A36', accent2: '#FFC233', accent3: '#33A1FD', fields: ['#FF5A36', '#FFC233', '#33A1FD', '#4CC38A', '#FF8FB1', '#1A1A1A'] },
    dark: { ground: '#0A0A0A', ink: '#F2F0EC', accent: '#B8300F', accent2: '#8C6200', accent3: '#1259A6', fields: ['#B8300F', '#8C6200', '#1259A6', '#1E7048', '#A63A64', '#FFC233'] } },
  { id: 'mineral', name: 'Mineral',
    light: { ground: '#EEEBE4', ink: '#121212', accent: '#B5C99A', accent2: '#E3B78A', accent3: '#9DB4C8', fields: ['#B5C99A', '#E3B78A', '#9DB4C8', '#D4A5A5', '#C9BE8F', '#7E9E8C'] },
    dark: { ground: '#161616', ink: '#EEEBE4', accent: '#4E6338', accent2: '#7A5430', accent3: '#3E5870', fields: ['#4E6338', '#7A5430', '#3E5870', '#7A4848', '#6A5E30', '#3A5A4A'] } },
  { id: 'candy', name: 'Candy',
    light: { ground: '#FFF6EC', ink: '#160F14', accent: '#FF9EC4', accent2: '#9ED8F0', accent3: '#FFD66B', fields: ['#FF9EC4', '#9ED8F0', '#FFD66B', '#B6E39C', '#C7A6FF', '#FFAE7A', '#6B2D8C'] },
    dark: { ground: '#1A0F1E', ink: '#FFF6EC', accent: '#A8345F', accent2: '#226C8A', accent3: '#866410', fields: ['#A8345F', '#226C8A', '#866410', '#3E7024', '#6A3EAA', '#A8501C', '#FFD66B'] } },
  { id: 'press', name: 'Press',
    light: { ground: '#EFEBE3', ink: '#0D0D0D', accent: '#E8483B', accent2: '#F2B134', accent3: '#3D7DD8', fields: ['#E8483B', '#F2B134', '#3D7DD8', '#56A86B', '#C9C2B2', '#0D0D0D'] },
    dark: { ground: '#0D0D0D', ink: '#EFEBE3', accent: '#B02A20', accent2: '#8A5E08', accent3: '#2A5CA8', fields: ['#B02A20', '#8A5E08', '#2A5CA8', '#2C6A3C', '#3A3A3A', '#EFEBE3'] } },
];
