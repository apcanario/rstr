/**
 * The Movement shelf (spec 5.1): palettes written by hand from a movement's own colours. It starts at R29 with a Flat
 * set (flat design of 2010 to 2014: bright, fully saturated, no shading). Every value is a colour of designmodo's
 * Flat UI Free (2013), read from `less/variables.less` of the npm package designmodo-flat-ui 2.3.0 (MIT and CC BY 3.0)
 * on 11 Dec 2026; names are the source's colour names. The combinations and both forms are written by hand; the
 * roles a style needs beyond these are filled by the library's completion rule (5.1).
 */
import type { Palette } from '../types';

/** designmodo Flat UI Free, less/variables.less. */
const F = {
  turquoise: '#1ABC9C', emerald: '#2ECC71', peterRiver: '#3498DB', amethyst: '#9B59B6', wisteria: '#8E44AD',
  wetAsphalt: '#34495E', midnightBlue: '#2C3E50', sunFlower: '#F1C40F', orange: '#F39C12', carrot: '#E67E22',
  alizarin: '#E74C3C', pomegranate: '#C0392B', clouds: '#ECF0F1', silver: '#BDC3C7', concrete: '#95A5A6', asbestos: '#7F8C8D',
};
export const FLAT_SOURCE = 'designmodo Flat UI Free (2013), less/variables.less, npm designmodo-flat-ui 2.3.0';

export const FLAT: Palette[] = [
  { id: 'flat-clouds', name: 'Flat Clouds',
    light: { ground: F.clouds, ink: F.midnightBlue, accent: F.alizarin, accent2: F.peterRiver, accent3: F.sunFlower },
    dark: { ground: F.midnightBlue, ink: F.clouds, accent: F.alizarin, accent2: F.peterRiver, accent3: F.sunFlower } },
  { id: 'flat-sun-flower', name: 'Flat Sun Flower',
    light: { ground: F.sunFlower, ink: F.midnightBlue, accent: F.alizarin, accent2: F.clouds, accent3: F.peterRiver },
    dark: { ground: F.midnightBlue, ink: F.sunFlower, accent: F.alizarin, accent2: F.clouds, accent3: F.peterRiver } },
  { id: 'flat-turquoise', name: 'Flat Turquoise',
    light: { ground: F.turquoise, ink: F.midnightBlue, accent: F.clouds, accent2: F.sunFlower, accent3: F.pomegranate },
    dark: { ground: F.midnightBlue, ink: F.clouds, accent: F.turquoise, accent2: F.sunFlower, accent3: F.alizarin } },
  { id: 'flat-emerald', name: 'Flat Emerald',
    light: { ground: F.emerald, ink: F.midnightBlue, accent: F.clouds, accent2: F.sunFlower, accent3: F.wisteria },
    dark: { ground: F.wetAsphalt, ink: F.clouds, accent: F.emerald, accent2: F.sunFlower, accent3: F.amethyst } },
  { id: 'flat-orange', name: 'Flat Orange',
    light: { ground: F.orange, ink: F.midnightBlue, accent: F.clouds, accent2: F.pomegranate, accent3: F.sunFlower },
    dark: { ground: F.midnightBlue, ink: F.clouds, accent: F.orange, accent2: F.alizarin, accent3: F.sunFlower } },
  { id: 'flat-wisteria', name: 'Flat Wisteria',
    light: { ground: F.clouds, ink: F.wisteria, accent: F.amethyst, accent2: F.turquoise, accent3: F.sunFlower },
    dark: { ground: F.wisteria, ink: F.clouds, accent: F.sunFlower, accent2: F.turquoise, accent3: F.amethyst } },
  { id: 'flat-pomegranate', name: 'Flat Pomegranate',
    light: { ground: F.clouds, ink: F.pomegranate, accent: F.alizarin, accent2: F.carrot, accent3: F.sunFlower },
    dark: { ground: F.pomegranate, ink: F.clouds, accent: F.sunFlower, accent2: F.orange, accent3: F.midnightBlue } },
  { id: 'flat-concrete', name: 'Flat Concrete',
    light: { ground: F.clouds, ink: F.wetAsphalt, accent: F.peterRiver, accent2: F.silver, accent3: F.asbestos },
    dark: { ground: F.wetAsphalt, ink: F.clouds, accent: F.peterRiver, accent2: F.concrete, accent3: F.silver } },
];
