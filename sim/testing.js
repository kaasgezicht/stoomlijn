// The testing switch in Settings (PLAN §60): the cash and the stores are kept full and nothing is locked. What the company
// really has is set aside in `world.real`: it is what a save holds, and it comes back when the switch is turned off.
// What was built or bought meanwhile stays.
export const FULL = { cash: 10_000_000, goods: 100_000 };

export function setUnlimited(world, on) {
  const { money, stores } = world;
  if (!on) {
    if (!world.real) return;
    money.cash = world.real.cash; stores.have = world.real.have; world.real = null;
    return;
  }
  world.real ??= { cash: money.cash, have: { ...stores.have } };
  money.cash = FULL.cash;
  for (const k in stores.have) stores.have[k] = FULL.goods;
}
