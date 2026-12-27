// A train as only old saves have it: with a works wagon, which can't be bought any more (PLAN §118.5). For tests.
import { fresh } from '../../sim/rail/upkeep.js';
import { freshOrders } from '../../sim/rail/orders.js';

export function oldTrain(w, depot, loco = 'tank', wagons = ['works']) {
  const id = w.trains.next, r = w.trains.place({ ...fresh(loco), ...freshOrders(), id, name: `${id}`, loco, wagons: [...wagons], depot, hold: false }, w.stations.depots.get(depot));
  if (r.id) { w.trains.next++; w.trains.world.stores.take(w.trains.bill(loco, wagons)); w.money.book('trains', -w.trains.price(loco, wagons), id); }
  return r;
}
