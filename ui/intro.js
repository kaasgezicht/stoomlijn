// The words and marks of a stage's introduction (S5, PLAN §118.3, sim/intro.js), shown on the guided start's card (ui/guide.js): what to do now, which button shines, the works it is about.
import { T } from './strings.js';
import { TRADES } from '../sim/intro.js';

const mid = i => [(i.track[0] + i.track[2]) >> 1, (i.track[1] + i.track[3]) >> 1];

/** The card's titles and pictures for stage id. */
export const introWords = id => ({ titles: { from: T.intro[id].title, to: T.intro[id].title, train: T.intro[id].title, end: T.intro[id].done }, skip: T.intro.skip, skipTip: T.intro.skipTip, done: T.lesson.done });
export const introIcon = id => { const i = { wood: 'logs', iron: 'iron', coal: 'coal' }[id]; return { from: i, to: i, train: 'trains', end: 'good' }; };

/** { step, text, press, at, marks } as the card takes them, or null: nothing to show now. */
export function introNow(w, build) {
  const s = w.intro.state(); if (!s || (!s.at && s.step !== 'end')) return null;
  const id = w.intro.on, W = T.intro[id], t = TRADES[id], mark = i => ({ x: mid(i)[0], y: mid(i)[1], name: i.name || T.find.works[i.type], ring: false });
  if (s.step === 'end') return { step: 'end', text: W.end, press: '', at: null, marks: [] };
  if (s.step === 'train') return { step: 'train', text: s.bought ? W.run : W.train, press: '', at: mid(s.from), marks: [] };
  return { step: s.step, text: W[s.step], press: build.state.tool ? '' : t.tool, at: mid(s.at), marks: [mark(s.at)] };
}
