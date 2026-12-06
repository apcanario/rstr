import type { Palette } from './types';
/**
 * Brutalist: two colours and one accent (spec 8.3). The first five are the spike's (Blackout and Klein
 * were dark, the rest light); the other form and Steel, Acid and Riot are R8's. R26 adds six (spec 5: a plain black on
* white, a newsprint, a link blue on white, a terminal green on black, and three clashing sets for Neo: Pop, Clash
 * and Riot, R8's pink set, which its new second and third accents make one) and gives every palette `accent2` and `accent3`, which only the Neo dialect paints with (R27); Heavy and Raw
 * ignore them. Every accent carries ink or ground at 4.5:1 (a card or a bar of it holds small text).
 */
export const BRUTAL: Palette[] = [
  { id: 'concrete', name: 'Concrete',
    light: { ground: '#EDEDEA', ink: '#0A0A0A', accent: '#FF3B00', accent2: '#2B4BFF', accent3: '#FFD400' },
    dark: { ground: '#1C1C1B', ink: '#EDEDEA', accent: '#FF3B00', accent2: '#6F86FF', accent3: '#FFD400' } },
  { id: 'blackout', name: 'Blackout',
    light: { ground: '#D8D8D4', ink: '#0A0A0A', accent: '#E8FF00', accent2: '#FF3B00', accent3: '#00C2FF' },
    dark: { ground: '#0A0A0A', ink: '#F2F2F0', accent: '#E8FF00', accent2: '#FF3B00', accent3: '#00C2FF' } },
  { id: 'hazard', name: 'Hazard',
    light: { ground: '#E8FF00', ink: '#0A0A0A', accent: '#FF3B00', accent2: '#00B3FF', accent3: '#FF7AC6' },
    dark: { ground: '#0A0A0A', ink: '#E8FF00', accent: '#FF3B00', accent2: '#00B3FF', accent3: '#FF7AC6' } },
  { id: 'alarm', name: 'Alarm',
    light: { ground: '#FF3B00', ink: '#0A0A0A', accent: '#F2F2F0', accent2: '#FFD400', accent3: '#7FD6FF' },
    dark: { ground: '#2A0B00', ink: '#FF5A1F', accent: '#F2F2F0', accent2: '#FFD400', accent3: '#7FD6FF' } },
  { id: 'klein', name: 'Klein',
    light: { ground: '#D8D8D4', ink: '#1F3BFF', accent: '#E8FF00', accent2: '#FFC2EB', accent3: '#FFFFFF' },
    dark: { ground: '#1F3BFF', ink: '#F2F2F0', accent: '#E8FF00', accent2: '#0A0A0A', accent3: '#FFFFFF' } },
  { id: 'steel', name: 'Steel',
    light: { ground: '#D9DDE1', ink: '#0B0D10', accent: '#0047FF', accent2: '#FF6B00', accent3: '#FFFFFF' },
    dark: { ground: '#0B0D10', ink: '#D9DDE1', accent: '#5A82FF', accent2: '#FF6B00', accent3: '#B9F500' } },
  { id: 'acid', name: 'Acid',
    light: { ground: '#F4F4F4', ink: '#111111', accent: '#00E05A', accent2: '#FF2FD0', accent3: '#FFE600' },
    dark: { ground: '#111111', ink: '#F4F4F4', accent: '#00E05A', accent2: '#FF2FD0', accent3: '#FFE600' } },
  { id: 'riot', name: 'Riot',
    light: { ground: '#FFD6E8', ink: '#0A0A0A', accent: '#FF0F7B', accent2: '#00D1C1', accent3: '#FFE600' },
    dark: { ground: '#0A0A0A', ink: '#FFD6E8', accent: '#FF0F7B', accent2: '#00D1C1', accent3: '#FFE600' } },
  // R26: plain black on white, the accent a flat grey (no colour; Neo's two others are the primaries). No channel of a
  // ground or ink at 0 or 255 (R26 smoke: Grain's noise clipped there fell under spec 9.4's 7 levels on a wall of type)
  { id: 'plain', name: 'Plain',
    light: { ground: '#F4F4F2', ink: '#141414', accent: '#BDBDBD', accent2: '#FF2B2B', accent3: '#FFE500' },
    dark: { ground: '#121212', ink: '#F4F4F2', accent: '#5C5C5C', accent2: '#FF2B2B', accent3: '#2B5BFF' } },
  // newsprint: grey-beige paper, black, one red
  { id: 'newsprint', name: 'Newsprint',
    light: { ground: '#E9E5DA', ink: '#1A1A1A', accent: '#B0201C', accent2: '#2F5DA8', accent3: '#F2C200' },
    dark: { ground: '#1F1E1B', ink: '#E9E5DA', accent: '#F05A55', accent2: '#5C8BD6', accent3: '#F2C200' } },
  // the link blue on white, visited purple as the accent
  { id: 'link', name: 'Link',
    light: { ground: '#F6F6F4', ink: '#1414E6', accent: '#551A8B', accent2: '#E00000', accent3: '#FFFF00' },
    dark: { ground: '#0A0A2A', ink: '#A8B8FF', accent: '#C9A0FF', accent2: '#FF5050', accent3: '#FFFF00' } },
  // a terminal: phosphor green on black, amber as the accent
  { id: 'terminal', name: 'Terminal',
    light: { ground: '#E4F0E2', ink: '#143D14', accent: '#007A00', accent2: '#FFB000', accent3: '#0057FF' },
    dark: { ground: '#121612', ink: '#3DF03D', accent: '#FFB000', accent2: '#00B7FF', accent3: '#FF3EA5' } },
  // three clashing sets for Neo (spec 5): flat, bright, one accent dominant
  { id: 'pop', name: 'Pop',
    light: { ground: '#FFF4D6', ink: '#111111', accent: '#FF5C8A', accent2: '#3DD6D0', accent3: '#FFD23F' },
    dark: { ground: '#1B1A2E', ink: '#FFF4D6', accent: '#FF5C8A', accent2: '#3DD6D0', accent3: '#FFD23F' } },
  { id: 'clash', name: 'Clash',
    light: { ground: '#C3F73A', ink: '#111111', accent: '#FF3EA5', accent2: '#5B9BFF', accent3: '#FFBE0B' },
    dark: { ground: '#14141F', ink: '#C3F73A', accent: '#FF3EA5', accent2: '#5B9BFF', accent3: '#FFBE0B' } },
];
