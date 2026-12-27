/**
 * The desktop layout (spec 10.1, DT-1): from 900 px wide the poster stands on the left over the full height and the controls in one
 * column beside it. The same query is in app.css. The height is in it so that a phone on its side, up to 960 x 440, keeps the
 * page it has (item 148).
 */
export const DESK = '(min-width: 900px) and (min-height: 600px)';
/** Rows of 48 px and more that the panel of the desktop layout holds, by the height of the window: the first that matches. */
export const DESK_ROWS: [number, number][] = [[1000, 10], [850, 8], [700, 6]];
/** The least size of a text on the desktop layout, px. */
export const DESK_TEXT = 14;
export const onDesk = (): boolean => typeof matchMedia === 'function' && matchMedia(DESK).matches;
