import type { Palette } from './types';
/**
 * Vaporwave's palettes for its second draw (spec 8.4): the same eight names, stronger. Dark is black space and a hot horizon;
 * light is a day in full colour, turquoise, pink and peach under navy ink, never white paper. `ground` is the floor.
 */
const W = { window: '#F6EFFF', windowInk: '#14062E', chrome: '#FFFFFF' };
const WL = { window: '#FFF8EC', windowInk: '#1B0636', chrome: '#FFFFFF' };
export const VAPOR_NOW: Palette[] = [
  { id: 'sunset', name: 'Sunset',
    light: { gradient: ['#6FE6E2', '#B4D6F8', '#FF9FD8', '#FFC07A'], ground: '#FFC2E4', ink: '#24063F', accent: '#FF1F8F', accent2: '#00A5BD', accent3: '#FFD23F', ...WL },
    dark: { gradient: ['#080124', '#3B0883', '#D91C88', '#FF8A3D'], ground: '#0A0220', ink: '#FFFFFF', accent: '#FF3FA4', accent2: '#19E3F2', accent3: '#FFD35C', ...W } },
  { id: 'night', name: 'Night',
    light: { gradient: ['#B9A2FF', '#E7A4F2', '#FF9DBE', '#FFE27A'], ground: '#D8C2FF', ink: '#1B0B4B', accent: '#F5147F', accent2: '#009E86', accent3: '#FFE14D', ...WL },
    dark: { gradient: ['#020008', '#0C0230', '#3B0A78', '#FF2E97'], ground: '#04010C', ink: '#FFFFFF', accent: '#FF2E97', accent2: '#05FFC8', accent3: '#FFE66D', ...W } },
  { id: 'miami', name: 'Miami',
    light: { gradient: ['#45DEDB', '#93EDE2', '#FFC2DD', '#FF8DBE'], ground: '#FFDDB0', ink: '#1F0A52', accent: '#FF2D87', accent2: '#0084B8', accent3: '#FFCF33', ...WL },
    dark: { gradient: ['#021427', '#05405E', '#BE2590', '#FF7A59'], ground: '#030D1C', ink: '#FFFFFF', accent: '#FF3D9A', accent2: '#1DF2E0', accent3: '#FFD166', ...W } },
  { id: 'mint', name: 'Mint',
    light: { gradient: ['#7DF2C8', '#B0EDF7', '#DFB6FF', '#FFAEDA'], ground: '#BDF7DF', ink: '#10233F', accent: '#F0289A', accent2: '#6B3DF5', accent3: '#FFD84D', ...WL },
    dark: { gradient: ['#010B0C', '#04323A', '#0F6A70', '#B65CFF'], ground: '#010A0C', ink: '#F0FFFB', accent: '#FF4FD8', accent2: '#2BFFB8', accent3: '#C6FF5E', ...W } },
  { id: 'grape', name: 'Grape',
    light: { gradient: ['#B096FF', '#DA9EFF', '#FF9CCB', '#FFC09A'], ground: '#CCB2FF', ink: '#240A4A', accent: '#E0218A', accent2: '#3F2BE0', accent3: '#FFC247', ...WL },
    dark: { gradient: ['#080015', '#24064F', '#8A14B8', '#FF6A8A'], ground: '#0B0220', ink: '#FFFFFF', accent: '#FF5FA8', accent2: '#7C9CFF', accent3: '#FFB347', ...W } },
  { id: 'outrun', name: 'Outrun',
    light: { gradient: ['#63C4FF', '#A6B6FF', '#FF8FC7', '#FFD35C'], ground: '#FFB4D8', ink: '#12083A', accent: '#F5107B', accent2: '#1257E6', accent3: '#FFD21F', ...WL },
    dark: { gradient: ['#000000', '#07001F', '#4A0440', '#FF1F6B'], ground: '#030008', ink: '#FFFFFF', accent: '#FF1F7A', accent2: '#22D3FF', accent3: '#FFD60A', ...W } },
  { id: 'lagoon', name: 'Lagoon',
    light: { gradient: ['#55D3F5', '#88EDDF', '#C9F5D0', '#FFCBE6'], ground: '#9CEDEA', ink: '#0B2350', accent: '#FF3FA0', accent2: '#0062D6', accent3: '#FFD94A', ...WL },
    dark: { gradient: ['#000A1C', '#00235F', '#0074C2', '#5CF2E3'], ground: '#00081A', ink: '#FFFFFF', accent: '#FF5AC8', accent2: '#2FE6FF', accent3: '#FFF09A', ...W } },
  { id: 'peach', name: 'Peach',
    light: { gradient: ['#FF9A9F', '#FFB199', '#FFD29A', '#C4ADFF'], ground: '#FFC9B2', ink: '#3A0A2E', accent: '#E3206E', accent2: '#7B2BD9', accent3: '#FFE14D', ...WL },
    dark: { gradient: ['#0A0210', '#3A0A3F', '#C8264F', '#FFA14A'], ground: '#0A0210', ink: '#FFFFFF', accent: '#FF5E62', accent2: '#14F1D9', accent3: '#FFE14D', ...W } },
];
