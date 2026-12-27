// The words of coal as a resource (PLAN §125): how long it lasts, the calls in time, buying it by hand, trains without it. Part of T (strings.js).
const n1 = (n, one, more) => `${n} ${n === 1 ? one : more}`, months = m => (m < 1 ? 'less than a month' : `about ${n1(Math.round(m), 'month', 'months')}`);
export const COAL_TEXT = {
  coal: {
    calls: [m => `Coal for ${months(m)}. Buy some, or bring it from a coal mine.`, m => `Coal for ${months(m)}. Without coal your trains stop.`, () => 'No coal left. Trains stop as their bunkers run empty.'],
    early: m => `Coal for ${months(m)}. Buy some in time: without coal trains stop.`,
    buy: (n, m) => `Buy ${n} t: ${m}`, bought: (n, m) => `Bought ${n} t of coal for ${m}.`, dear: n => `Not enough money for ${n} t of coal.`, none: 'Not enough money for 10 t of coal. Borrow some, or sell a train or what is in store.',
    // the coal panel
    lasts: m => `Lasts ${months(m)}`, empty: 'None left: trains stop as their bunkers run empty.', plenty: 'Your coal lines bring more than your engines burn.', idle: 'No engine is burning any now.',
    ways: 'Or bring it yourself, from a mine to a factory:', later: 'You can bring it yourself later on.', away: (kind, n) => `${kind}, ${n} tiles away`, show: 'Show me',
    // trains
    waits: 'Waiting for coal', dry: 'Out of coal: a crew brings some as soon as there is some in store', crew: s => `Out of coal: a crew brings some, ${s} s away`, fills: 'Out of coal: the crew fills the bunker',
    alert: (n, many) => `${many ? 'Trains' : 'Train'} ${n} ${many ? 'stand' : 'stands'} still without coal.`, alertBuy: open => (open ? 'Buy some, or bring it from a coal mine.' : 'Buy some.'), alertCrew: 'A crew brings some to where it ran dry.', sellHere: 'It can be sold where it stands',
  },
};
