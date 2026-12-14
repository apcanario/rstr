import type { StyleId } from '../spec';
import { brutal } from './brutal';
import { pomo } from './pomo';
import { swiss } from './swiss';
import type { Style } from './types';
import { vapor } from './vapor';
import { tiles } from './tiles';
export const STYLES: Record<StyleId, Style> = { swiss, pomo, brutal, vapor, tiles };
export type { Style } from './types';
