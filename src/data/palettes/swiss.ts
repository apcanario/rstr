import type { Palette } from './types';
/**
 * Swiss (spec 5, 8.1): ground, ink, one accent, and at most a second accent. Every palette carries `accent2` and a
 * `gradient` of two or three stops, used by the Now dialect only (R25); Zurich ignores them. The first six are the
 * spike's, each in the form it had there (Night and Pine were dark, the rest light); Orange and Magenta came at R5.
 * R24 adds six (spec 5: a black and white with the accent equal to ink, a red ground, a black ground with one colour,
 * two ink pairs chosen to overprint well, and a blue and red on paper) and gives every palette its second accent.
 */
export const SWISS: Palette[] = [
  { id: 'paper', name: 'Paper',
    light: { ground: '#F2EFE8', ink: '#161616', accent: '#E4002B', accent2: '#1B3FAB', gradient: ['#E4002B', '#1B3FAB'] },
    dark: { ground: '#171615', ink: '#F2EFE8', accent: '#F0233F', accent2: '#4C78FF', gradient: ['#F0233F', '#4C78FF'] } },
  { id: 'signal', name: 'Signal',
    light: { ground: '#E4002B', ink: '#FFFFFF', accent: '#161616', accent2: '#FFD400', gradient: ['#FFD400', '#FF7A00', '#161616'] },
    dark: { ground: '#7A0016', ink: '#FFFFFF', accent: '#161616', accent2: '#F6C700', gradient: ['#F6C700', '#161616'] } },
  { id: 'night', name: 'Night',
    light: { ground: '#E6E3DC', ink: '#111113', accent: '#F04E24', accent2: '#2B59C3', gradient: ['#F04E24', '#2B59C3'] },
    dark: { ground: '#111113', ink: '#EDEAE3', accent: '#FF5A36', accent2: '#5B8CFF', gradient: ['#FF5A36', '#5B8CFF'] } },
  { id: 'yellow', name: 'Yellow',
    light: { ground: '#F6C700', ink: '#141414', accent: '#141414', accent2: '#E4002B', gradient: ['#E4002B', '#141414'] },
    dark: { ground: '#141414', ink: '#F7F4EE', accent: '#F6C700', accent2: '#FF3B3B', gradient: ['#F6C700', '#FF3B3B'] } },
  { id: 'cobalt', name: 'Cobalt',
    light: { ground: '#F2EFE8', ink: '#161616', accent: '#1B3FAB', accent2: '#E4002B', gradient: ['#1B3FAB', '#7FA3FF'] },
    dark: { ground: '#0D1838', ink: '#F2EFE8', accent: '#4C78FF', accent2: '#FF5A5F', gradient: ['#4C78FF', '#A9C0FF'] } },
  { id: 'pine', name: 'Pine',
    light: { ground: '#EEEDE6', ink: '#10241D', accent: '#0F5B46', accent2: '#F6C700', gradient: ['#0F5B46', '#F6C700'] },
    dark: { ground: '#0F5B46', ink: '#F2EFE8', accent: '#F6C700', accent2: '#7FD1B9', gradient: ['#F6C700', '#7FD1B9'] } },
  { id: 'orange', name: 'Orange',
    light: { ground: '#EFEDE6', ink: '#1A1A1A', accent: '#FF5F00', accent2: '#1B3FAB', gradient: ['#FF5F00', '#FFC400'] },
    dark: { ground: '#1A1A1A', ink: '#EFEDE6', accent: '#FF6A13', accent2: '#4C78FF', gradient: ['#FF6A13', '#FFC400'] } },
  { id: 'magenta', name: 'Magenta',
    light: { ground: '#F4EEEA', ink: '#1A1416', accent: '#D6006F', accent2: '#F6C700', gradient: ['#D6006F', '#FF8A3D', '#F6C700'] },
    dark: { ground: '#1A1416', ink: '#F4EEEA', accent: '#FF2E93', accent2: '#FFD400', gradient: ['#FF2E93', '#FFD400'] } },
  // R24: black and white, the accent equal to the ink; the second accent a grey for Now's blends only
  { id: 'mono', name: 'Mono',
    light: { ground: '#F4F3EF', ink: '#111111', accent: '#111111', accent2: '#8C8C8C', gradient: ['#111111', '#8C8C8C', '#F4F3EF'] },
    dark: { ground: '#0E0E0E', ink: '#F4F3EF', accent: '#F4F3EF', accent2: '#7A7A7A', gradient: ['#F4F3EF', '#7A7A7A'] } },
  // a red ground with black type, a different red from Signal's
  { id: 'vermilion', name: 'Vermilion',
    light: { ground: '#F0452B', ink: '#111111', accent: '#FFFFFF', accent2: '#FFD400', gradient: ['#FFFFFF', '#FFD400'] },
    dark: { ground: '#8A1A0E', ink: '#F6F1E7', accent: '#FFB000', accent2: '#111111', gradient: ['#FFB000', '#F0452B'] } },
  // a black ground with one colour (spec 5). Its light form is dark on purpose, a charcoal ground with off-white type and
  // the yellow; the dark form is pure black with the orange, so Light and Dark still read apart (review R24 M3)
  { id: 'black', name: 'Black',
    light: { ground: '#2E2E2E', ink: '#FAF8F3', accent: '#FFD000', accent2: '#F2EFE8', gradient: ['#FFD000', '#FF6A00'] },
    dark: { ground: '#000000', ink: '#FFFFFF', accent: '#FF4F1F', accent2: '#FFFFFF', gradient: ['#FF4F1F', '#FFB000'] } },
  // two inks chosen to overprint well (spec 5): a blue and a fluorescent pink, as riso inks multiply
  { id: 'riso', name: 'Riso',
    light: { ground: '#F2EFE8', ink: '#1D3B8C', accent: '#FF4F9A', accent2: '#1D3B8C', gradient: ['#FF4F9A', '#1D3B8C'] },
    dark: { ground: '#111A3A', ink: '#F2EFE8', accent: '#FF6FAE', accent2: '#5C7CFA', gradient: ['#FF6FAE', '#5C7CFA'] } },
  // and a teal and an orange
  { id: 'teal', name: 'Teal',
    light: { ground: '#F1EEE6', ink: '#0B4650', accent: '#FF6B1A', accent2: '#0E8A99', gradient: ['#FF6B1A', '#0E8A99'] },
    dark: { ground: '#0A2A30', ink: '#F1EEE6', accent: '#FF7A2E', accent2: '#3FB6C2', gradient: ['#FF7A2E', '#3FB6C2'] } },
  // a blue and a red on paper
  { id: 'ultramarine', name: 'Ultramarine',
    light: { ground: '#F3F1EC', ink: '#121212', accent: '#2B2BE0', accent2: '#E4002B', gradient: ['#2B2BE0', '#E4002B'] },
    dark: { ground: '#0B0B3B', ink: '#F3F1EC', accent: '#6A6AFF', accent2: '#FF3355', gradient: ['#6A6AFF', '#FF3355'] } },
];
