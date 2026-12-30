/**
 * The theme of the page, beside its sheet (src/app/app.css): what a sheet cannot say. The one of rstr is the app as it is, so nothing stands
 * here. Another home of the app puts a file of its own in its place (tools/build.mjs --theme), and changes nothing else. All that such a
 * file can say: src/look.ts.
 */
import type { Look } from '../look';

const theme: Partial<Look> = {};
export default theme;
