// The coach (PLAN §20, §74): four wheels, five compartments, 1.85 tiles over buffers. S: pixels a unit.
import { cylX } from '../../render/voxel.js';
import { frame, guards, wheels } from './under.js';
import { sideOf, shell, roof, lampTop, doorware, footboard, endware } from './side.js';

const H = 13.5, AXLES = [-8, 8], LEN = 5.3, DOOR = 1.65, XS = [-2, -1, 0, 1, 2].map(i => i * LEN);     // the compartments: their middles, a door in each with a window either side
export const COACH_WHEELS = wheels(AXLES, { disc: true });

export function coach(S = 4) {
  const T = { w: 5, text: 'THIRD' }, _ = { w: 3.2 }, sign = [T, _, { w: 4.6, text: '975' }, _, T], between = XS.slice(1).map(x => x - LEN / 2);
  const face = sideOf(S, {
    open: XS.flatMap(x => [{ x, w: DOOR, door: true, blind: 0 }, { x: x - 1.85, w: 0.85, blind: 0 }, { x: x + 1.85, w: 0.85, blind: 0 }]), waist: XS.map((x, i) => ({ x, ...sign[i] })),
    eaves: [...XS.map(x => ({ x, w: DOOR + 0.5, louvre: true })), ...between.map(x => ({ x, w: LEN - DOOR - 1 }))], low: [-H + 0.1, ...between, H - 0.1], posts: [],
  });
  return [
    ...frame(S, 13.6, { len: 1.5 }), ...guards(S, AXLES, { half: 2.9 }), ...shell(S, H, face, () => null), ...roof(S, H, 17, between), ...XS.flatMap(x => lampTop(S, x, 16.9)),
    ...doorware(S, XS, DOOR, XS.filter((_, i) => !sign[i].text)), ...footboard(S, -12.9, 12.9, 4.6), ...endware(S, -H, -1), ...endware(S, H, 1),
    ...(S > 1 ? [cylX(0, 3, 0.8, -4, 3.6, 'castI'), ...[-3, 2.6].map(x => cylX(0, 3, 0.9, x - 0.15, x + 0.15, 'soot'))] : []),                                   // the gas holder
  ];
}
