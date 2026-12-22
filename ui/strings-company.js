// The words for money, villages, news and where people go; part of ui/strings.js (T), which is what everyone imports.
export const COMPANY = {
  fin: {
    title: 'Money', tip: 'Money: cash, loan and the books', cash: 'Cash', loan: 'Loan', of: m => `of ${m}`,
    borrow: s => `Borrow ${s}`, repay: s => `Repay ${s}`, borrowed: s => `Borrowed ${s}.`, repaid: s => `Repaid ${s}.`,
    cantBorrow: 'That is the most the bank will lend.', cantRepay: 'Not enough cash to repay.',
    interest: p => `Interest ${p}% a year, paid each month.`, broke: 'Out of money: you can\'t build or buy until the fares bring cash in. Trains keep running.',
    thisMonth: 'This month', lastMonth: 'Last month', allTime: 'All time',
    kinds: { fares: 'Fares', freight: 'Freight', running: 'Running costs', upkeep: 'Overhauls', market: 'Market', interest: 'Interest', build: 'Building', trains: 'Trains' },
    net: 'Total', pace: 'Pace', paces: { normal: 'Normal', long: 'Long game' },
    paceTips: { normal: 'A train between two villages pays for itself in about 5 minutes.', long: 'Everything trains bring in, and running costs, are halved: about 10 minutes.' },
    tabs: { money: 'Money', books: 'Books', graphs: 'Graphs', trains: 'Trains', stations: 'Stations' },
    value: 'Company value', valueShort: 'Value', valueTip: 'Cash less the loan, plus what your trains, stations, track and stores would bring in',
    repayAll: 'Repay all', interestNow: m => `Now ${m} a month.`, room: m => `You can still borrow ${m}.`, noLoan: 'You have no loan.',
    level: 'Difficulty', levels: { relaxed: 'Relaxed', normal: 'Normal', hard: 'Hard', custom: 'Custom' }, levelTip: 'Sets Income and Costs below',
    year: y => `${y}`, worth: 'Value and cash', cashLine: 'Cash', perMonth: 'Earned each month', perYear: 'Earned each year', earnedTip: 'Income less running costs, overhauls, market and interest; without building and trains', noGraph: 'The graphs start when the first month is over.',
    last12: 'Last 12 months', noTrains: 'No trains yet.', noStations: 'No passenger or goods station has been used yet.', people: n => `${n.toLocaleString('en')} on and off`,
    trainsHow: 'What each train earned less its costs, its price included.', stationsHow: 'Half of what a trip earns counts for where it began, half for where it ended.',
    income: 'Income', costs: 'Costs', incomeTip: 'Fares, freight pay and the goods you deliver', costsTip: 'Building, trains, repairs, running costs and coal, in money and in goods', times: f => `×${f < 1 ? f.toFixed(2) : f.toFixed(1)}`,
  },
  // villages and news (PLAN §38)
  village: {
    levels: ['hamlet', 'village', 'town', 'city'], info: (l, n) => `A ${l} with ${n} homes.`,
    next: (l, p) => `${p}% of the way to a ${l}`, top: 'It has grown as far as it can.',
    how: 'It grows with every passenger on or off here, faster when its stations are rated well, and with goods brought to a wood workshop or factory nearby.', none: 'No station serves it yet. It grows once passengers come and go.',
    more: n => `(and ${n} more)`, newsTitle: 'News', newsTip: 'News', noNews: 'Nothing yet. Bring a train to a village.',
    news: { first: n => `The first train serves ${n}!`, grew: (n, l) => `${n} has grown into a ${l}!` },
  },
  // a depot, its store and the track office (PLAN §48)
  depot: {
    figs: { speed: 'Speed', pull: 'Pull', power: 'Power', range: 'Coal' }, kmh: v => `${v} km/h`, kn: v => `${v} kN`, kw: v => `${v} kW`, coal: v => `${v} t`,
    engines: 'Engines', wagons: 'Add wagons', train: 'Your train', chosen: 'Chosen', takeOff: 'Take off', seats: n => `${n} seats`, load: n => `${n} t`, mends: 'mends track', lack: s => `${s} short`,
    now: 'Now', then: 'With it', breaks: 'Breakdowns', wears: 'Wear', bill: 'Overhaul bill', time: 'Overhaul time', nowSend: 'You pick the worn track and send a train.', thenSend: 'Repair trains go when your conditions are met.', locked: 'Locked',
    title: 'Depot', plain: 'A plain depot: fuel, water and overhauls.', shed: 'With an engine shed: engines are serviced here, and overhauled cheaper and quicker.',
    store: 'Store', storeTip: 'Buy trains and upgrades', tabs: { trains: 'Trains', upgrades: 'Upgrades' }, inside: 'In the depot', empty: 'No train is in.', back: 'Back',
    here: 'For this depot', company: 'For the whole company', done: 'Built', build: m => `Build for ${m}`,
    engineShed: 'Engine shed', shedInfo: (c, p, o) => `Trains come by themselves for a service (about ${c} an engine): then they break down ${p}% less and wear slower. Overhauls cost ${o}% less and take half the time.`,
    office: 'Track office', officeInfo: 'Sends your repair trains to worn track by itself. You set when they go.', officeLocked: (n, need) => `Mend ${need} pieces of track with repair trains first (now ${n}).`,
    needs: 'It takes', shedBuilt: 'Engine shed built.', officeBuilt: 'Track office opened: set when repair trains go.', settings: 'Automatic repairs',
    unlocked: 'Track office unlocked: buy it in a depot\'s Store under Upgrades, and repair trains go by themselves.',
    on: 'Send repair trains by themselves', off: 'Off: you send them', stage: 'Go when track is so worn that trains slow to', stages: v => `${v} km/h`, least: 'With at least so many worn pieces together', keep: 'Always keep this much iron', tonnes: n => `${n} t`,
    waiting: n => `${n} piece${n === 1 ? '' : 's'} worn that much and waiting.`, out: n => `Sent by the office: train ${n}.`,
    why: { none: 'Nothing to mend.', train: 'No repair train may go: buy an engine with a works wagon, or switch one on in its Repair panel.', busy: 'All repair trains are busy.', iron: 'Not enough iron above what you keep.', way: 'No repair train can get there now.' },
    gang: 'Sent by the track office', gangTip: 'On: the track office may send this train. Off: only you do.',
  },
  // where passengers are going (PLAN §39)
  going: { title: 'Going to', anywhere: 'anywhere', others: 'other places', change: s => `change at ${s}`,
    none: (names, more) => `No train takes people to ${names.join(more > 0 ? ', ' : ' or ')}${more > 0 ? ` or ${more} more ${more > 1 ? 'places' : 'place'}` : ''}.` },
};
