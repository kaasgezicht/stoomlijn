// The words and marks of the second train's lesson (PLAN §105, sim/lesson.js), shown on the guided start's card (ui/guide.js): what to
// do now, what shines, where the rings go; its last page.
import { T } from './strings.js';

const L = T.lesson;
export const LESSON_ICON = { loop: 'loop', signals: 'signals', run: 'play', end: 'good' };

/** { step, text, press, at, marks } as the card takes them, or null: nothing to show now. */
export function lessonNow(w, build) {
  const s = w.lesson.state(); if (!s) return null;
  const tool = build.state.tool, one = (text, press, tiles = []) => ({ step: s.step, text, press, at: tiles[0] || null, marks: tiles.map(([x, y]) => ({ x, y, ring: true })) }), at = s.signals.map(g => [g.x, g.y]);
  if (s.step === 'loop') {
    if (!s.at) return one(L.noRoom, 'template'); const p = [[s.at.x, s.at.y]];
    if (tool !== 'template') return one(L.loop, 'template', p);
    const c = build.fixed && build.state.check; if (c && c.status === 'red' && c.reasons.every(r => r.code === 'train')) return { ...one(L.wait, 'speed', p), at: null };
    return c && c.status !== 'red' ? { ...one(L.build, 'build', p), at: null } : one(L.loopPut, '', p);
  }
  if (s.step === 'signals') return tool === 'signals' ? one(at.length > 1 ? L.put : L.put2, '', at) : one(L.signals, 'signals', at);
  if (s.step === 'run') return { ...one(L.run, 'speed', at), marks: [] };
  return one(L.end, '');
}
