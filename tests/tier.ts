/**
 * The tier (row gate or full run), read from GATE_TIER as the toolkit's gate sets it (.agent/gate.toml). `small` is the
 * row gate: a loop over seeds or cases walks its small count. Anything else, unset too, is the full run: every count as
 * it was before B4. Rules for a test that loops:
 * - a rule that must hold on every design runs at both tiers, over `seeds(full, small)` designs;
 * - a floor that only shows the loop met something (`n` over 50) is `floor(50)`: at small, more than none;
 * - a share or a coverage over many seeds (a percentage, "every layout appears") is asserted under `if (FULL)`: the bar
 *   was measured at the full count and means nothing at the small one.
 */
export const FULL = process.env.GATE_TIER !== 'small';
/** How many seeds a loop walks. A full count is never lowered here; the small one covers the seven text variants. */
export const seeds = (full: number, small = 7): number => (FULL ? full : Math.min(full, small));
/** The least a count has to exceed (toBeGreaterThan) to show the loop met its case. */
export const floor = (full: number, small = 0): number => (FULL ? full : Math.min(full, small));
/**
 * The first text layer list (layerMix, src/engine/proof.ts) of a run over lists: lists 0 to 47 are one level throughout,
 * so a short run starts at 40, at the last level alone and then the mixed lists.
 */
export const LISTS = FULL ? 0 : 40;
/** Every k-th of a list of cases at small, from `from`, and at least one of a list that is not empty; all of them at full. */
export const some = <T>(cases: readonly T[], k: number, from = 0): T[] => (FULL ? [...cases] : cases.filter((_, i) => i % k === (from % k) % Math.max(1, Math.min(k, cases.length))));
