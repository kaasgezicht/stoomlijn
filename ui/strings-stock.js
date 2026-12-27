// What the i button on a card in the store says (ui/stockinfo.js puts it together with the figures from data/stock.json; so no
// figures of the game here, only years and records of the real engines). Part of T.
const times = f => (f === 2 ? 'twice' : `${f} times`);
export const STOCK_TEXT = {
  stockInfo: {
    good: 'Good', bad: 'Less good', speed: 'Speed', hills: 'Hills', coal: 'Coal', real: 'The real one', load: 'Loading', unload: 'Unloading', size: 'Size', carries: 'Carries',
    both: v => `${v} km/h, forwards and backwards.`, slower: (v, b) => `${v} km/h, but only ${b} km/h with the engine at the back.`,
    slope: t => `it pulls ${t} t up the steepest slope. With more it only crawls.`, thrift: p => ` It burns ${p}% less for the same work.`,
    bunker: (c, w) => `room for ${c} t, and ${w} t of water. It fills up at depots and stations, but not at halts.`,
    seats: n => `${n} passengers, between stations near villages.`, tonnes: (t, what) => `${t} t of ${what}.`,
    weight: (len, a, b) => `${len} tiles long. ${a} t empty${b ? `, ${b} t full` : ''}.`,
    locos: {
      tank: { use: 'A small engine for any short line.', good: 'pulls away well and runs just as fast backwards.', bad: 'slow on long lines, and its coal and water don\'t last long.' },
      terrier: { use: 'The cheapest engine, for short trains on level lines.', good: 'costs little to buy and to run, and runs just as fast backwards.', bad: 'the weakest of all, and the slowest.',
        real: 'built from 1872 for the crowded lines of London and Brighton. Some still run today.' },
      mixed: { use: 'For fast passenger trains and lighter goods trains.', good: 'quick, and strong enough for most trains.', bad: 'slow backwards; too dear to run on a short line.' },
      stirling: { use: 'For light, fast passenger trains.', good: 'very fast on level track.', bad: 'only one pair of wheels drives it, so it is weak on hills.',
        real: 'Patrick Stirling\'s engine of 1870 for the Great Northern Railway. Its driving wheels are eight feet tall (2.4 m). No. 1 is kept by the National Railway Museum.' },
      goods: { use: 'For loaded goods trains.', good: 'pulls hard, also uphill, and is cheap for its strength.', bad: 'not fast, and slow backwards.' },
      heavy: { use: 'For the longest and heaviest goods trains.', good: 'the strongest of all, on any hill.', bad: 'dear to run: it needs a heavy train to be worth it.' },
      s36: { use: 'For fast, heavy passenger trains.', good: 'strong, quick and sparing with coal.', bad: 'dear, and slow backwards.',
        real: 'built from 1908 by Maffei in Munich for the Bavarian railways. Later it pulled the Rheingold express.' },
      express: { use: 'For long passenger trains over long distances.', good: 'a high speed with a full train.', bad: 'burns the most coal, and is dear to run.',
        real: 'built from 1926, one of the first standard engines of the German state railway. Some were still at work in the 1970s.' },
      mallard: { use: 'For the longest and fastest passenger lines.', good: 'the fastest of all, and sparing with coal.', bad: 'the dearest of all; it needs long, straight lines to show its speed.',
        real: 'on 3 July 1938 it reached 203 km/h (126 mph): still the record for steam.' },
      crane: { use: 'Mends worn track, with iron from your stores. It leaves its depot when there is work and goes home when it is done.', good: 'does it all alone, lets other trains by where it can, and runs just as fast backwards.', bad: 'takes no wagons and has no route: it earns nothing itself.' },
    },
    cargo: { wood: 'logs', bulk: 'coal or iron ore, one kind at a time' },
    where: { wood: ['the crane of a wood station at a sawmill.', 'the crane of a wood station at a wood workshop.'], bulk: ['the chute of a coal and iron station at a mine.', 'the pit of a coal and iron station at a factory.'] },
    wagons: {
      coach: { use: 'The plain coach.', good: 'cheap and light.', bad: 'one door, so a crowd takes a while.' },
      longCoach: { use: 'For busy lines.', good: 'many seats, and two doors: people get on and off faster.', bad: 'long and heavy; it needs a longer platform.' },
      first: { use: 'For passengers who pay more.', good: f => `a passenger in first class pays ${times(f)} the fare.`, bad: 'fewer seats, and dearer.' },
      longFirst: { use: 'For long lines with many passengers.', good: f => `every passenger pays ${times(f)} the fare, and it has two doors.`, bad: 'the dearest coach, and heavy.' },
      brake: { use: 'A coach with room for the guard.', good: 'looks right at the end of a train.', bad: 'fewer seats than a plain coach. A train does not need one.' },
      timber: { use: 'For the wood line.', good: 'light and short.', bad: 'carries nothing back.' },
      longTimber: { use: 'For a busy wood line.', good: 'takes as much as two timber wagons in a little less length.', bad: 'heavy when full; carries nothing back.' },
      hopper: { use: 'For coal and iron.', good: 'light and short.', bad: 'carries nothing back.' },
      bigHopper: { use: 'For a busy mine.', good: 'takes as much as two hoppers, and fills and empties faster.', bad: 'heavy when full; carries nothing back.' },
      works: { use: 'Turns a train into a repair train, which mends worn track. It is no longer sold: the repair engine does this now.', good: 'one is enough for a train.', bad: 'it carries no passengers or goods, and uses iron from your stores.' },
    },
  },
};
