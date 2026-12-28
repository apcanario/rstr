/** The copier pass (spec 8.2), shared by Postmodern's photocopy dialect and Punk / Zine (8.17): over everything, type included. */
import { bounds } from '../../geom';
import { GRAPHICS } from '../../graphics';
import { chooseParams } from '../../graphics/params';
import { mkGraphic } from '../../items';
import { mix } from '../../rng';
import type { Item } from '../../scene';
import type { PartCtx } from '../types';

/** `own`: a style's own values where Advanced has set none. */
export function copierPass(c: PartCtx, items: readonly Item[], own: Record<string, number> = {}): Item[] {
  const { W, H, spec } = c;
  // the dark edges keep off every text item (review R6 S3): the free distance from each side to the text
  let kL = W, kR = W, kT = H;
  for (const it of items) {
    if (it.kind !== 'text') continue;
    const b = bounds(it.quad);
    kL = Math.min(kL, b.x); kR = Math.min(kR, W - (b.x + b.w)); kT = Math.min(kT, b.y);
  }
  // its own stream off the graphic seed: the pass never shifts what the graphics draw
  const g = mkGraphic('copier', { x: 0, y: 0, w: W, h: H }, mix(spec.seeds.graphic, 0xc0b1e5), 0, {}, [], { ...own, ...chooseParams(GRAPHICS.copier, spec.params) });
  g.keep = { l: Math.max(0, kL) / W, r: Math.max(0, kR) / W, t: Math.max(0, kT) / H };
  g.layer = 'ground';
  g.pass = true;
  return [g];
}
