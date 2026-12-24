// The Route tool joining track and the depot's taps, by touch on a phone (scene joins).
import * as joins from './joins.js';
export const query = joins.query;
export const device = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
export const run = (page, t) => joins.run(page, t, true);
